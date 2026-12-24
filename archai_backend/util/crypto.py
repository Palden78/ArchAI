import os
from datetime import datetime, timezone
from typing import Annotated

import bcrypt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from starlette import status

from repository.relational import getDb, User

JWT_SECRET_KEY = os.environ["JWT_SECRET_KEY"]

def verifyPwd(plain_password, hashed_password):
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def createJwtToken(data: dict, expires_delta: int = 30 * 24 * 3600):  # 30 days
    to_encode = data.copy()
    expire = datetime.now(timezone.utc).timestamp() + expires_delta
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm="HS256")
    return encoded_jwt

oauth2Scheme = OAuth2PasswordBearer(tokenUrl="user/oauth2/getAccessToken")
def getSubjectOfJwt(token: Annotated[str, Depends(oauth2Scheme)],
                    db: Annotated[Session, Depends(getDb)]):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        # Decode and verify the token signature
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms="HS256")

        # Extract the 'sub' claim from the payload
        username: str = payload.get("sub")

        if username is None:
            raise credentials_exception

        # check for existence
        user = db.query(User).filter(User.user_name == username,
                                     User.is_active == True).first()
        if user is None:
            raise credentials_exception

        return username

    except JWTError:
        # Raises error if token is invalid or expired
        raise credentials_exception