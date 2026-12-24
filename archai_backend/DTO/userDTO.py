from pydantic import Field, EmailStr, BaseModel


class UserCreateRequest(BaseModel):
    invitationCode: str = Field()
    username: str = Field()
    userPassword: str = Field()
    userEmail: EmailStr = Field()

    class Config:
        str_strip_whitespace = True
