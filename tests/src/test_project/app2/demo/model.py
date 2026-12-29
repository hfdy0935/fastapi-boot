from pydantic import BaseModel


class User(BaseModel):
    id: str
    name: str
    gender: str
    position: str
    department: str
    level: int


def make_user(user_id: str, position: str) -> User:
    return User(
        id=user_id,
        name='张三',
        gender='男',
        position=position,
        department='平台研发',
        level=1,
    )
