import json
import re
import time
import xml.etree.ElementTree as ET
from typing import Any, Dict

import requests
from langchain_core.messages import HumanMessage, SystemMessage
from loguru import logger

from factory.factory import Factory

GROBID_URL = "http://grobid:8070/api/processFulltextDocument"
GROBID_TIMEOUT = 60
METADATA_LLM_MODEL = "deepseek-v4-flash"


def _call_grobid(pdf_bytes: bytes) -> str:
    logger.info("GROBID: calling {} with {}B payload (timeout={}s)", GROBID_URL, len(pdf_bytes), GROBID_TIMEOUT)
    t0 = time.time()
    response = requests.post(
        GROBID_URL,
        files={"input": ("document.pdf", pdf_bytes, "application/pdf")},
        data={"consolidateHeader": "0", "consolidateCitations": "0"},
        timeout=GROBID_TIMEOUT,
    )
    elapsed = time.time() - t0
    logger.info("GROBID: response status={} in {:.1f}s (response_size={}B)", response.status_code, elapsed, len(response.content))
    response.raise_for_status()
    return response.text


def _extract_tei_sections(tei_xml: str) -> str:
    try:
        root = ET.fromstring(tei_xml)
        ns = {"tei": "http://www.tei-c.org/ns/1.0"}
        parts = []

        title_el = root.find(".//tei:titleStmt/tei:title", ns)
        if title_el is not None and title_el.text:
            parts.append(f"Title: {title_el.text.strip()}")

        abstract_el = root.find(".//tei:abstract", ns)
        if abstract_el is not None:
            abstract_text = " ".join(abstract_el.itertext()).strip()
            if abstract_text:
                parts.append(f"Abstract: {abstract_text[:2000]}")

        body_el = root.find(".//tei:body", ns)
        if body_el is not None:
            body_text = " ".join(body_el.itertext()).strip()
            if body_text:
                parts.append(f"Body excerpt: {body_text[:3000]}")

        return "\n\n".join(parts)
    except ET.ParseError:
        return tei_xml[:5000]


def _extract_metadata_with_llm(text_excerpt: str) -> Dict[str, Any]:
    llm = Factory.makeOpenAIModel(temperature=0, streaming=False, model=METADATA_LLM_MODEL)

    system_prompt = (
        "You are an expert in archaeological literature. "
        "Extract structured metadata from the provided text excerpt. "
        "Return ONLY a valid JSON object with these exact fields:\n"
        '- "sites": comma-separated archaeological site names (empty string if none)\n'
        '- "period": comma-separated historical/archaeological periods (empty string if none)\n'
        '- "cultures": comma-separated cultures or civilizations (empty string if none)\n'
        '- "excavation_context": brief excavation context description (empty string if none)\n'
        "All values must be strings. Return nothing outside the JSON object."
    )

    user_prompt = f"Extract archaeological metadata from this text:\n\n{text_excerpt}"

    response = llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=user_prompt),
    ])

    content = response.content if hasattr(response, "content") else str(response)

    json_match = re.search(r"\{[\s\S]*\}", content)
    if json_match:
        parsed = json.loads(json_match.group())
    else:
        parsed = json.loads(content)

    return {k: str(v) if v is not None else "" for k, v in parsed.items()}


def extract_metadata(pdf_bytes: bytes) -> Dict[str, Any]:
    """
    Extract archaeological metadata from PDF bytes via GROBID + LLM.

    Always returns a flat dict with scalar values safe for ChromaDB metadata.
    Never raises — returns {"grobid_status": "failed"} on any error.
    """
    try:
        tei_xml = _call_grobid(pdf_bytes)
    except Exception as e:
        logger.error("GROBID call failed, skipping metadata extraction: {}", e)
        return {"grobid_status": "failed"}

    try:
        text_excerpt = _extract_tei_sections(tei_xml)
        logger.info("GROBID TEI extracted, excerpt length={}; calling {} for structured metadata...", len(text_excerpt), METADATA_LLM_MODEL)
        t0 = time.time()
        raw = _extract_metadata_with_llm(text_excerpt)
        logger.info("LLM metadata extraction completed in {:.1f}s", time.time() - t0)
        result: Dict[str, Any] = {
            "sites": raw.get("sites", ""),
            "period": raw.get("period", ""),
            "cultures": raw.get("cultures", ""),
            "excavation_context": raw.get("excavation_context", ""),
            "grobid_status": "ok",
        }
        logger.info("Metadata extraction succeeded: sites={!r} period={!r} cultures={!r}", result["sites"], result["period"], result["cultures"])
        return result
    except Exception as e:
        logger.error("Metadata LLM extraction failed: {}", e)
        return {"grobid_status": "failed"}
