from fastapi_boot.core import Controller, Get, Prefix
from fastapi_boot.mcp_utils import MCPTool
from shared import BaseResp


@Controller('/mcp', tags=['MCP'])
class MCPController:
    @MCPTool('greet_tool')
    @Get('/greet', response_model=BaseResp[str])
    async def greet(self, name: str):
        """MCP 问候接口"""
        return BaseResp(data=f'hello {name}')

    @Prefix()
    class EchoMCPController:
        @MCPTool()
        @Get('/echo/{text}', response_model=BaseResp[dict[str, str]])
        async def echo(self, text: str):
            """MCP 回显接口"""
            return BaseResp(data={'text': text})
