from fastapi import FastAPI
from fastmcp import FastMCP

from shared import BaseResp


def register_native_tools(app: FastAPI, mcp: FastMCP) -> None:
    @mcp.tool(name='get_user')
    @app.get(
        '/mcp/native/user/{user_id}',
        response_model=BaseResp[dict[str, str]],
        tags=['MCP'],
    )
    def get_user(user_id: str, position: str):
        """原生 @mcp.tool：同时保留 HTTP 路由。"""
        return BaseResp.ok(data={'id': user_id, 'position': position})
