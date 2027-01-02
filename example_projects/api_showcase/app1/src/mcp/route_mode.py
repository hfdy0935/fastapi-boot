from typing import Annotated

from fastapi import Body, Depends, Query
import mcp_types

from fastapi_boot import Controller, Get, Prefix, use_dep
from fastapi_boot.mcp_utils import MCPTool
from shared import BaseResp
from .deps import (
    use_chained_offset,
    use_default_offset,
    use_offset_with_default,
    use_user_agent,
)
from .models import OrderUser


@Controller('/mcp/route', tags=['MCP'])
class MCPRouteController:
    offset = use_dep(use_default_offset)
    # route 走 HTTP：use_dep 的参数由 OpenAPI 描述，step 会作为可选工具入参出现
    scaled = use_dep(use_offset_with_default)
    chained = use_dep(use_chained_offset)

    # route 模式走 HTTP/OpenAPI，依赖用 FastAPI 的 Depends 即可，不需要加 fastmcp 的 Depends
    @MCPTool.route()
    @Get('', response_model=BaseResp[dict])
    def route_mode(
        self,
        a: int,
        # route 形参上的 Depends 由 HTTP 层解析，无需加 fastmcp 的 Depends
        both: Annotated[int, Depends(use_default_offset)],
        b: str = Query(..., description="必传"),
        user: OrderUser = Body(default=None, description="可选"),
    ):
        """CBV + route 模式：Depends、Request 与 Pydantic 模型由 HTTP 层解析。"""
        return BaseResp(
            data={
                'a': a,
                'b': b,
                'both': both,
                'offset': self.offset,
                'scaled': self.scaled,
                'chained': self.chained,
                'user': user,
            }
        )

    # route 模式能解析 Request 形参：同一个 use_dep 在 route 侧正常（对照 endpoint 的报错用例）
    @Prefix('/request-dep')
    class RequestDepController:
        ua = use_dep(use_user_agent)

        @MCPTool.route()
        @Get('', response_model=BaseResp[dict[str, str]])
        def route_request_dep(self):
            """route 模式 + use_dep(Request)：MCP 调用正常。"""
            return BaseResp(data={'ua': self.ua})


@MCPTool.route(
    name='new_tool_name_for_toute_mcp_tool_type',
    version='0.0.1',
    title='title1',
    description='desc1',
    icons=[mcp_types.Icon(src='111')],
    tags={'123', '321'},
    annotations=None,
    output_schema=None,
    meta={'111': '222'},
    auth=None,
)
@Get('/mcp-bare-route', response_model=BaseResp[dict[str, int]], tags=['MCP'])
def bare_route(q: int):
    """顶层 FBV + route 模式。"""
    return BaseResp(data={'q': q})


@MCPTool.route()
@Controller('/mcp-fbv/route', tags=['MCP']).get(
    '', response_model=BaseResp[dict[str, int]]
)
def fbv_route(q: int):
    """链式 FBV + route 模式。"""
    return BaseResp(data={'q': q})


mcp_route_controllers = [MCPRouteController, bare_route, fbv_route]
