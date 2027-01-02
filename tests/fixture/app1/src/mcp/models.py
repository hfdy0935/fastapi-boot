from pydantic import BaseModel


class OrderUser(BaseModel):
    id: int
    name: str
    age: int
    friends: list[int]
