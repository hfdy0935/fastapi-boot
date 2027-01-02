from typing import Annotated

from fastapi import Body, Depends, Query
from fastmcp.dependencies import Depends as MCPDepends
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


@Controller('/mcp/endpoint', tags=['MCP'])
class MCPEndpointController:
    # use_dep 由框架自动补 fastmcp 的 Depends，endpoint 模式下无需用户再写
    offset = use_dep(use_default_offset)
    scaled = use_dep(use_offset_with_default)
    chained = use_dep(use_chained_offset)

    @MCPTool.endpoint(name='cbv_endpoint', tags={'mcp'})
    @Get('', response_model=BaseResp[dict])
    def endpoint_mode(
        self,
        a: int,
        # endpoint 形参上的 Depends（非 use_dep）框架不处理，需自己再加 fastmcp 的 Depends
        both: Annotated[
            int, Depends(use_default_offset), MCPDepends(use_default_offset)
        ],
        b: str = Query(..., description="必传"),
        user: OrderUser = Body(default=None, description="可选"),
    ):
        """CBV + endpoint 模式：双 Depends 与 Pydantic 模型由服务端解析。"""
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

    # endpoint 模式的 use_dep 无法解析 Request 形参：MCP 调用会报错，仅用于演示/测试
    @Prefix('/request-dep')
    class RequestDepController:
        ua = use_dep(use_user_agent)

        @MCPTool.endpoint(name='endpoint_request_dep')
        @Get('', response_model=BaseResp[dict[str, str]])
        def endpoint_request_dep(self):
            """endpoint 模式 + use_dep(Request)：MCP 调用报错。"""
            return BaseResp(data={'ua': self.ua})


@MCPTool.endpoint(
    name='tool_name',
    version='0.0.1',
    title='tool_title',
    description='tool_description',
    icons=[mcp_types.Icon(src='')],
    tags={'tool'},
    output_schema={
        'type': 'object',
        'properties': {
            'q': {'type': 'integer'},
            'aaa': {'type': 'string', 'required': False},
        },
    },
    annotations=None,
    meta={'自定义字段': '自定义值'},
    app=True,
    task=None,
    timeout=None,
    auth=None,
    run_in_thread=True,
)
@Get('/mcp-bare', response_model=BaseResp[dict[str, int]], tags=['MCP'])
def bare_endpoint(q: int):
    """顶层 FBV + endpoint 模式。"""
    return BaseResp(data={'q': q})


@MCPTool.endpoint(name='fbv_endpoint')
@Controller('/mcp-fbv/endpoint', tags=['MCP']).get(
    '', response_model=BaseResp[dict[str, int]]
)
def fbv_endpoint(q: int):
    """链式 FBV + endpoint 模式。"""
    return BaseResp(data={'q': q})


mcp_endpoint_controllers = [MCPEndpointController, bare_endpoint, fbv_endpoint]
