from pydantic import BaseModel, Field


class UserCreate(BaseModel):
    name: str = Field(max_length=20)
    phone: str


class UserVO(BaseModel):
    id: int
    name: str
    phone: str
