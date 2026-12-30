import asyncio

from fastapi import FastAPI, WebSocket
from fastapi.testclient import TestClient
import pytest

from fastapi_boot.core import Controller, Get, Prefix, WS, provide_app, use_dep
from fastapi_boot.core.constants import PropNameConstant
from fastapi_boot.mcp_utils import MCPTool


@MCPTool('unit_core_mcp_fbv_tool')
@Get('/unit-core-mcp-fbv')
def unit_core_mcp_fbv(q: str = 'x'):
    return {'q': q}


@pytest.mark.asyncio
async def test_mcp_class_and_fbv_tools_registered_and_callable():
    @Controller('/unit-core-mcp')
    class McpController:
        @MCPTool('unit_class_tool', description='class tool')
        @Get('/hello')
        async def hello(self, name: str):
            return {'hello': name}

        @Prefix()
        class Nested:
            @MCPTool()
            @Get('/echo/{text}')
            async def echo(self, text: str):
                return {'text': text}

    app = FastAPI()
    mcp = app.mcp()
    provide_app(app=app, controllers=[unit_core_mcp_fbv, McpController], mcp=mcp)

    tools = await mcp.list_tools()
    tool_map = {tool.name: tool for tool in tools}
    assert 'unit_core_mcp_fbv_tool' in tool_map
    assert 'unit_class_tool' in tool_map
    assert 'echo' in tool_map
    assert tool_map['unit_class_tool'].description == 'class tool'

    result = await mcp.call_tool('unit_class_tool', {'name': 'world'})
    assert 'world' in result.content[0].text

    result = await mcp.call_tool('echo', {'text': 'hi'})
    assert 'hi' in result.content[0].text

    result = await mcp.call_tool('unit_core_mcp_fbv_tool', {'q': 'value'})
    assert 'value' in result.content[0].text


def test_mcp_invalid_usage_returns_original_endpoint():
    def plain_function():
        return 'ok'

    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):
        result = MCPTool()(plain_function)

    assert result is plain_function

    def endpoint_with_invalid_record():
        return 'ok'

    setattr(
        endpoint_with_invalid_record,
        PropNameConstant.CONTROLLER_ROUTE_RECORD,
        'not-a-record',
    )
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):
        result = MCPTool()(endpoint_with_invalid_record)

    assert result is endpoint_with_invalid_record


@pytest.mark.asyncio
async def test_mcp_tool_with_parameterless_use_dep_and_normal_endpoint():
    async def dependency():
        return 'dep-value'

    @Controller('/unit-core-mcp-mixed')
    class MixedController:
        value = use_dep(dependency)

        @MCPTool('unit_dep_tool')
        @Get('/tool')
        async def tool(self, name: str):
            return {'name': name, 'value': self.value}

        @Get('/normal')
        def normal(self):
            return {'normal': True}

    app = FastAPI()
    mcp = app.mcp()
    provide_app(app=app, controllers=[MixedController], mcp=mcp)

    tools = await mcp.list_tools()
    assert [tool.name for tool in tools] == ['unit_dep_tool']

    result = await mcp.call_tool('unit_dep_tool', {'name': 'world'})
    assert 'world' in result.content[0].text
    assert 'dep-value' in result.content[0].text

    assert TestClient(app).get('/unit-core-mcp-mixed/normal').json() == {
        'normal': True
    }


@pytest.mark.asyncio
async def test_mcp_reversed_decorator_order_warns_and_keeps_http_route():
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):

        @Controller('/unit-core-mcp-bad')
        class BadOrderController:
            @Get('/hello')
            @MCPTool()
            def hello(self):
                return {'ok': True}

    app = FastAPI()
    mcp = app.mcp()
    provide_app(app=app, controllers=[BadOrderController], mcp=mcp)

    assert TestClient(app).get('/unit-core-mcp-bad/hello').json() == {'ok': True}
    assert await mcp.list_tools() == []


@pytest.mark.asyncio
async def test_mcp_auto_and_custom_endpoint_routes():
    @Controller('/unit-mcp-auto')
    class AutoController:
        @MCPTool('unit_auto_tool')
        @Get('/hello')
        def hello(self):
            return {'ok': True}

    app = provide_app(controllers=[AutoController])
    assert any(getattr(route, 'path', None) == '/mcp' for route in app.routes)

    custom_app = FastAPI()
    mcp = custom_app.mcp('/assistant')
    provide_app(app=custom_app, controllers=[AutoController], mcp=mcp)
    assert any(
        getattr(route, 'path', None) == '/assistant' for route in custom_app.routes
    )
    tools = await mcp.list_tools()
    assert [tool.name for tool in tools] == ['unit_auto_tool']


def test_mcp_on_websocket_warns_and_keeps_route():
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):

        @Controller('/unit-core-mcp-ws')
        class WsController:
            @MCPTool()
            @WS('/ws')
            async def ws(self, websocket: WebSocket):
                await websocket.accept()
                await websocket.send_json({'ok': True})
                await websocket.close()

    app = provide_app(controllers=[WsController])
    with TestClient(app).websocket_connect('/unit-core-mcp-ws/ws') as websocket:
        assert websocket.receive_json() == {'ok': True}
