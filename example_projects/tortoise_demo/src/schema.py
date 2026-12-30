from pydantic import BaseModel


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(BaseModel):
    name: str
    age: int
