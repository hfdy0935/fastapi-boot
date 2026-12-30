from fastapi_boot.core import Controller, Get
from fastapi_boot.mcp_utils import MCPTool
from shared import BaseResp


# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀
@MCPTool()
@Get('/mcp-bare', response_model=BaseResp[dict[str, str]], tags=['MCP'])
def mcp_bare_get(q: str):
    """MCP 顶层 FBV 接口"""
    return BaseResp(data={'q': q})


# 链式 FBV：挂在 Controller 上，共享 Controller 前缀
@MCPTool()
@Controller('/mcp-fbv', tags=['MCP']).get('/get', response_model=BaseResp[str])
def mcp_fbv_get():
    """MCP 链式 FBV 接口"""
    return BaseResp(data='mcp_fbv_get')


mcp_fbv_controllers = [mcp_bare_get, mcp_fbv_get]
