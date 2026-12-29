from typing import Annotated

from fastapi import FastAPI, Path

from fastapi_boot.core import provide_app
from src.test_project.shared import BaseResp
from .demo.controller import SubAppController
from .demo.model import User, make_user
from .mcp.tools import register_mcp_tools

app = FastAPI()
# 显式传入自定义 FastMCP 实例，演示与原生 @mcp.tool 共用
mcp = app.mcp()
provide_app(app=app, controllers=[SubAppController], mcp=mcp)


@app.get('/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])
def get_user(
    user_id: Annotated[str, Path()], position: str
) -> BaseResp[User]:
    """查询用户信息"""
    return BaseResp.ok(data=make_user(user_id, position))


register_mcp_tools(app, mcp)
