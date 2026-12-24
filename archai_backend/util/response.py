from typing import Any, Optional, Generic, TypeVar
from pydantic import BaseModel
from fastapi import HTTPException

T = TypeVar("T")


class SuccessResponse(BaseModel, Generic[T]):
    """
    Success response model
    Use this as response_model in FastAPI endpoints for automatic documentation
    """
    message: str = "Success"
    data: Optional[T] = None
    code: int = 200


class FailResponse(BaseModel):
    """
    Fail/Error response model
    Use this as response_model in FastAPI endpoints for automatic documentation
    """
    message: str
    data: Optional[Any] = None
    code: int


def success(data: Optional[Any] = None, message: str = "Success") -> SuccessResponse:
    """
    Create a success response using the SuccessResponse model

    Args:
        data: Response data
        message: Success message

    Returns:
        SuccessResponse: Success response instance
    """
    return SuccessResponse(message=message, data=data)


def fail(code: int, message: str, data: Optional[Any] = None):
    """
    Create a fail response by raising HTTPException with proper status code

    Args:
        code: HTTP status code
        message: Error message (required)
        data: Additional error data

    Raises:
        HTTPException: with the specified status code and fail response format
    """
    raise HTTPException(
        status_code=code,
        detail={
            "message": message,
            "data": data,
            "code": code
        }
    )

