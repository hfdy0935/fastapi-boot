from typing import Annotated

from fastapi import FastAPI, Path
from fastmcp import FastMCP

from shared import BaseResp
from ..demo.model import User, make_user


def register_mcp_tools(app: FastAPI, mcp: FastMCP) -> None:
    @mcp.tool
    @app.get('/mcp/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])
    def get_user(
        user_id: Annotated[str, Path()], position: str
    ) -> BaseResp[User]:
        """MCP 查询用户信息"""
        return BaseResp.ok(data=make_user(user_id, position))
