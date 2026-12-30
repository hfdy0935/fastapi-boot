from typing import Generic, TypeVar
from pydantic import BaseModel

T = TypeVar('T')


class BaseResp(BaseModel, Generic[T]):
    code: int = 200
    msg: str = '请求成功'
    data: T | None = None
