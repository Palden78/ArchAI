import hmac
import os
from typing import Annotated

import bcrypt
from fastapi import APIRouter, Depends
from fastapi.params import Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from DTO.userDTO import UserCreateRequest
from util.crypto import verifyPwd, createJwtToken, getSubjectOfJwt
from util.response import success, fail
from repository.relational import getDb, User

from loguru import logger

router = APIRouter(
    prefix="/user",
    tags=["user"],
)

INVITATION_CODE = os.environ.get("INVITATION_CODE")



@router.post('/create')
def createUser(requestBody: Annotated[UserCreateRequest, Body()], db: Annotated[Session, Depends(getDb)]):
    """
    Create a new user
    :return: null data with success message
    """

    if not INVITATION_CODE:
        logger.error("INVITATION_CODE is not configured")
        return fail(message="Registration is not configured", code=500)

    if not hmac.compare_digest(requestBody.invitationCode, INVITATION_CODE):
        logger.warning("Invalid invitation code for email: {}", requestBody.userEmail)
        return fail(message="Invalid invitation code", code=400)

    # check duplicate username or email
    existingUser = db.query(User).filter(
        (User.user_name == requestBody.username) | (User.user_email == requestBody.userEmail)
    ).first()
    if existingUser:
        logger.warning("User already exists for username: {}", requestBody.userName)
        return fail(message="User already exists", code=400)

    rawPassword = requestBody.userPassword
    encryptedPassword = bcrypt.hashpw(rawPassword.encode('utf-8'), bcrypt.gensalt())

    newUser = User(
        user_name=requestBody.username,
        user_password=encryptedPassword.decode("utf-8"),
        user_email=requestBody.userEmail
    )

    db.add(newUser)
    db.commit()
    return success(data=None, message="User created successfully")

# todo: to be deleted
@router.get("/testToken")
def test(sub: Annotated[str, Depends(getSubjectOfJwt)]):
    return success(sub)

@router.post("/oauth2/getAccessToken")
def getOAuth2Token(form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
                         db: Annotated[Session, Depends(getDb)]):
    logger.debug("Received OAuth2 token request for username: {}", form_data.username)

    userName = form_data.username
    userPassword = form_data.password
    matchUser = db.query(User).filter(User.user_name == userName).first()

    if not matchUser:
        logger.warning("User not found for username: {}", userName)
        return fail(message="Invalid username or password", code=401)
    if not verifyPwd(userPassword, matchUser.user_password):
        logger.warning("Invalid password for username: {}", userName)
        return fail(message="Invalid username or password", code=401)

    accessToken = createJwtToken(data={"sub": matchUser.user_name})

    return {"access_token": accessToken, "token_type": "bearer"}
