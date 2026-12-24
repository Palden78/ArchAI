import json
import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from loguru import logger
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from factory.factory import Factory

MAX_FINDING_ROWS = 20
ALLOWED_FINDING_COLUMNS = {
    "id",
    "find_id",
    "utm_hemisphere",
    "utm_zone",
    "area_utm_easting_meters",
    "area_utm_northing_meters",
    "context_number",
    "find_number",
    "material",
    "category",
    "director_notes",
    "batch_year",
    "batch_number",
    "batch_piece",
    "weight_grams",
    "volume_millimeter_cubed",
    "type",
    "opening_date",
    "closing_date",
}
FORBIDDEN_SQL_TOKENS = (
    "insert",
    "update",
    "delete",
    "drop",
    "alter",
    "truncate",
    "create",
    "grant",
    "revoke",
    "comment",
    "copy",
    "union",
)
_FORBIDDEN_SQL_PATTERN = re.compile(
    r"\b(?:" + "|".join(FORBIDDEN_SQL_TOKENS) + r")\b"
)


def _coerce_message_content(raw: Any) -> str:
    if isinstance(raw, str):
        return raw
    if isinstance(raw, list):
        collected: list[str] = []
        for item in raw:
            if isinstance(item, str):
                collected.append(item)
            elif isinstance(item, dict) and isinstance(item.get("text"), str):
                collected.append(item["text"])
            else:
                collected.append(str(item))
        return "".join(collected)
    return str(raw)


def _extract_json_object(raw: Any) -> dict[str, Any]:
    raw = _coerce_message_content(raw).strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


def _make_json_safe(value: Any) -> Any:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {key: _make_json_safe(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_make_json_safe(item) for item in value]
    return value


def _sanitize_finding_sql(sql: str) -> str:
    candidate = (sql or "").strip()
    if candidate.endswith(";"):
        candidate = candidate[:-1].strip()

    normalized = re.sub(r"\s+", " ", candidate).strip()
    lowered = normalized.lower()

    if not lowered.startswith("select "):
        raise ValueError("Only SELECT queries are allowed for finding search.")

    if " from find_record" not in lowered:
        raise ValueError("Finding query must read from find_record.")

    if _FORBIDDEN_SQL_PATTERN.search(lowered):
        raise ValueError("Generated SQL contains forbidden statements.")

    if "--" in normalized or "/*" in normalized or "*/" in normalized:
        raise ValueError("SQL comments are not allowed.")

    if lowered.count(";") > 0:
        raise ValueError("Only a single SQL statement is allowed.")

    if " limit " not in lowered:
        normalized = f"{normalized} LIMIT {MAX_FINDING_ROWS}"

    limit_match = re.search(r"\blimit\s+(\d+)\b", normalized, flags=re.IGNORECASE)

    selected_columns = re.search(
        r"select\s+(.*?)\s+from\s+find_record\b",
        normalized,
        flags=re.IGNORECASE,
    )
    if not selected_columns:
        raise ValueError("Unable to validate selected columns.")

    raw_columns = selected_columns.group(1).strip()
    # Strip leading DISTINCT / ALL so "DISTINCT *" and "DISTINCT col" are handled uniformly
    bare_columns = re.sub(r"^(?:DISTINCT|ALL)\s+", "", raw_columns, flags=re.IGNORECASE).strip()
    if bare_columns != "*":
        for column in [part.strip() for part in bare_columns.split(",")]:
            # Strip alias (AS ...) first
            expr = re.split(r"\s+as\s+", column, maxsplit=1, flags=re.IGNORECASE)[0].strip()
            # Allow aggregate / scalar functions: COUNT(*), SUM(col), AVG(col), etc.
            if re.match(r"^\w+\s*\(", expr, flags=re.IGNORECASE):
                continue
            column_name = expr.split(".")[-1].strip('"')
            if column_name not in ALLOWED_FINDING_COLUMNS:
                raise ValueError(f"Column '{column_name}' is not allowed in finding search.")

    return normalized


async def _generate_finding_sql(question: str) -> tuple[str, str]:
    logger.info("Generating finding SQL for question={}", question)
    llm = Factory.makeOpenAIModel(temperature=0, streaming=False, model="qwen3.6-plus")
    system_prompt = (
        "You translate archaeological finding questions into safe PostgreSQL SELECT queries. "
        "Return JSON only with keys sql and rationale. "
        "The only available table is find_record. "
        "Allowed columns are: "
        + ", ".join(sorted(ALLOWED_FINDING_COLUMNS))
        + ". "
        "Use only these columns. Never join other tables. Never write anything except a SELECT. "
        "Always include a LIMIT clause. For complete results, use pagination with OFFSET and LIMIT across multiple queries. "
        "Interpret '2023 年末' or 'end of 2023' as dates between 2023-10-01 and 2023-12-31 inclusive. "
        "For artifact similarity like '类似青铜器', use ILIKE against material, category, and type with bronze-related keywords. "
        "Prefer selecting concise columns useful for answering: find_id, material, category, type, batch_year, opening_date, closing_date, weight_grams, director_notes. "
        "If the question is ambiguous, make the most reasonable assumption and mention it in rationale."
    )
    user_prompt = f"Question: {question}"

    response = await llm.ainvoke(
        [
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ]
    )
    logger.debug("Raw finding SQL model response={}", _coerce_message_content(response.content))
    payload = _extract_json_object(response.content)
    sql = payload.get("sql")
    rationale = payload.get("rationale", "")
    if not isinstance(sql, str) or not sql.strip():
        raise ValueError("Model did not return a valid SQL string.")
    sanitized_sql = _sanitize_finding_sql(sql)
    logger.info("Sanitized finding SQL={}", sanitized_sql)
    return sanitized_sql, str(rationale)


async def query_findings_from_question(db: Session, question: str) -> dict[str, Any]:
    logger.info("query_findings_from_question started for question={}", question)
    sql, rationale = await _generate_finding_sql(question)
    logger.info("Generated finding SQL: {}", sql)
    logger.debug("Finding SQL rationale: {}", rationale)

    try:
        logger.info("Executing finding SQL against database")
        rows = db.execute(text(sql)).mappings().all()
    except SQLAlchemyError as exc:
        logger.exception("Finding SQL execution failed: {}", exc)
        raise ValueError("Finding query execution failed.") from exc

    serialized_rows = [_make_json_safe(dict(row)) for row in rows]
    logger.info("Finding SQL execution completed: row_count={}", len(serialized_rows))
    if serialized_rows:
        logger.debug("First finding row={}", serialized_rows[0])
    return {
        "sql": sql,
        "rationale": rationale,
        "row_count": len(serialized_rows),
        "rows": serialized_rows,
    }
