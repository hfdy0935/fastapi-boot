from typing import Generic, TypeVar
from pydantic import BaseModel

T = TypeVar('T')


class BaseResp(BaseModel, Generic[T]):
    code: int = 200
    msg: str = '请求成功'
    data: T | None = None

    @classmethod
    def ok(cls, msg: str = '请求成功', data: T | None = None) -> 'BaseResp[T]':
        return cls(msg=msg, data=data)


class MiddlewareCounter:
    count = 0
