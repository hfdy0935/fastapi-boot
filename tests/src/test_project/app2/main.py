from typing import Annotated, Generic, TypeVar

from fastapi import FastAPI, Path
from pydantic import BaseModel

from fastapi_boot.core import provide_app
from .demo.controller import SubAppController

app = FastAPI()
mcp = app.mcp()
provide_app(app=app, controllers=[SubAppController], mcp=mcp)

T = TypeVar('T')


class BaseResp(BaseModel, Generic[T]):
    code: int = 200
    msg: str = ''
    data: T | None = None

    @classmethod
    def ok(cls, msg: str = '请求成功', data: T | None = None):
        return cls(msg=msg, data=data)


class User(BaseModel):
    id: str
    name: str
    gender: str
    position: str
    field: str
    aaa: int


@mcp.tool
@app.get('/user/{abc}', response_model=BaseResp[User])
def get_user(
    user_id: str, position: str, abc: Annotated[str, Path()]
) -> BaseResp[User]:
    return BaseResp.ok(
        data=User(
            id=user_id,
            name='xxx',
            gender='',
            position=position,
            field='我是新增的字段',
            aaa=111,
        )
    )
