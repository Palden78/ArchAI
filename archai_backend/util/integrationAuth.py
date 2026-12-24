import hmac
import os
from typing import Annotated

from fastapi import Header, HTTPException
from starlette import status


def requireFindingApiKey(
        x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
):
    expected_api_key = os.environ.get("FINDING_API_KEY")
    if not expected_api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="FINDING_API_KEY is not configured",
        )

    if not x_api_key or not hmac.compare_digest(x_api_key, expected_api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    return True
