from fastapi import FastAPI, WebSocket
from fastapi.testclient import TestClient
import pytest

from fastapi_boot import (
    Controller,
    Get,
    Prefix,
    WS,
    provide_app,
    use_dep,
)
from fastapi_boot.core.constants import PropNameConstant
from fastapi_boot.mcp_utils import MCPTool


@MCPTool.endpoint('unit_core_mcp_fbv_tool')
@Get('/unit-core-mcp-fbv')
def unit_core_mcp_fbv(q: str = 'x'):
    return {'q': q}


@pytest.mark.asyncio
async def test_mcp_class_and_fbv_tools_registered_and_callable():
    """endpoint 模式：CBV / 顶层 FBV / @Prefix 内的工具都能注册并调用。"""

    @Controller('/unit-core-mcp')
    class McpController:
        @MCPTool.endpoint('unit_class_tool', description='class tool')
        @Get('/hello')
        async def hello(self, name: str):
            return {'hello': name}

        @Prefix()
        class Nested:
            @MCPTool.endpoint()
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


@pytest.mark.asyncio
async def test_mcp_route_tool_params_apply_and_override_openapi_defaults():
    """route 模式的 MCPTool.route(...) 参数会生效：显式传的覆盖 OpenAPI，
    未传的回退到 OpenAPI 的 operationId / 路由 docstring / tags；
    output_schema=None 显式关闭 outputSchema。"""

    @Controller('/unit-mcp-route-params')
    class ParamsController:
        @MCPTool.route(
            name='fake_name',
            title='fake_title',
            description='tool description',
            tags={'tool_tag'},
            meta={'custom': 'meta'},
            output_schema=None,
        )
        @Get('/configured', operation_id='configured_tool')
        def configured(self, q: str):
            """docstring description."""
            return {'q': q}

        @MCPTool.route()
        @Get('/default', operation_id='default_tool')
        def default(self, q: str):
            """docstring description."""
            return {'q': q}

    app = FastAPI()
    mcp = app.mcp()
    provide_app(app=app, controllers=[ParamsController], mcp=mcp)

    tool_map = {t.name: t for t in await mcp.list_tools()}

    # 显式传参：name 覆盖 operationId，其它字段按传入值写入，output_schema=None 关闭
    configured = tool_map['fake_name']
    assert 'configured_tool' not in tool_map
    assert configured.title == 'fake_title'
    assert configured.description == 'tool description'
    assert configured.tags == {'tool_tag'}
    assert configured.meta['custom'] == 'meta'
    assert configured.output_schema is None

    # 未传参：name/description 回退到 OpenAPI 推导结果（operationId / docstring），
    # output_schema 来自返回值推导（dict 不是对象 schema 时可能为空）
    default = tool_map['default_tool']
    assert default.description == 'docstring description.'


@pytest.mark.asyncio
async def test_mcp_route_task_skips_app_without_route_tools():
    """只有声明了 route 模式工具的 app 才挂载 HTTP MCP 路由；普通 app 不挂。"""

    @Controller('/unit-mcp-route-owner')
    class RouteOwnerController:
        @MCPTool.route()
        @Get('/tool')
        def tool(self):
            return {'ok': True}

    route_app = FastAPI()
    route_mcp = route_app.mcp()
    provide_app(app=route_app, controllers=[RouteOwnerController], mcp=route_mcp)

    @Controller('/unit-mcp-plain')
    class PlainController:
        @Get('/ping')
        def ping(self):
            return 'pong'

    plain_app = FastAPI()
    provide_app(app=plain_app, controllers=[PlainController])

    assert [tool.name for tool in await route_mcp.list_tools()]
    assert not any(getattr(route, 'path', None) == '/mcp' for route in plain_app.routes)


@pytest.mark.parametrize('decorator_factory', [MCPTool.endpoint, MCPTool.route])
def test_mcp_invalid_usage_returns_original_endpoint(decorator_factory):
    """MCPTool 装饰在无路由记录的函数上时告警并原样返回函数（不破坏原函数）。"""

    def plain_function():
        return 'ok'

    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):
        result = decorator_factory()(plain_function)

    assert result is plain_function

    def endpoint_with_invalid_record():
        return 'ok'

    setattr(
        endpoint_with_invalid_record,
        PropNameConstant.CONTROLLER_ROUTE_RECORD,
        'not-a-record',
    )
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):
        result = decorator_factory()(endpoint_with_invalid_record)

    assert result is endpoint_with_invalid_record


@pytest.mark.asyncio
async def test_mcp_tool_with_parameterless_use_dep_and_normal_endpoint():
    """带 use_dep 的工具能正常调用，同 controller 的普通 HTTP 路由也不受影响。"""

    async def dependency():
        return 'dep-value'

    @Controller('/unit-core-mcp-mixed')
    class MixedController:
        value = use_dep(dependency)

        @MCPTool.endpoint('unit_dep_tool')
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

    assert TestClient(app).get('/unit-core-mcp-mixed/normal').json() == {'normal': True}


@pytest.mark.asyncio
async def test_mcp_reversed_decorator_order_warns_and_keeps_http_route():
    """MCPTool 放在路由装饰器上面（顺序反了）时告警，但 HTTP 路由照常工作。"""
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):

        @Controller('/unit-core-mcp-bad')
        class BadOrderController:
            @Get('/hello')
            @MCPTool.endpoint()
            def hello(self):
                return {'ok': True}

    app = FastAPI()
    mcp = app.mcp()
    provide_app(app=app, controllers=[BadOrderController], mcp=mcp)

    assert TestClient(app).get('/unit-core-mcp-bad/hello').json() == {'ok': True}
    assert await mcp.list_tools() == []


@pytest.mark.asyncio
async def test_mcp_auto_and_custom_endpoint_routes():
    """未传 mcp 时自动创建 /mcp 路由；传入自定义 MCP 时沿用其路径并原样返回。"""

    @Controller('/unit-mcp-auto')
    class AutoController:
        @MCPTool.endpoint('unit_auto_tool')
        @Get('/hello')
        def hello(self):
            return {'ok': True}

    app, mcp = provide_app(controllers=[AutoController])
    assert any(getattr(route, 'path', None) == '/mcp' for route in app.routes)
    assert mcp is not None
    assert [tool.name for tool in await mcp.list_tools()] == ['unit_auto_tool']

    custom_app = FastAPI()
    custom_mcp = custom_app.mcp('/assistant')
    _, returned_mcp = provide_app(
        app=custom_app, controllers=[AutoController], mcp=custom_mcp
    )
    assert returned_mcp is custom_mcp
    assert any(
        getattr(route, 'path', None) == '/assistant' for route in custom_app.routes
    )
    tools = await returned_mcp.list_tools()
    assert [tool.name for tool in tools] == ['unit_auto_tool']


def test_mcp_on_websocket_warns_and_keeps_route():
    """WS 路由不支持注册为 MCP 工具：告警但 WS 路由本身仍可用。"""
    with pytest.warns(UserWarning, match='invalid MCP decorator usage'):

        @Controller('/unit-core-mcp-ws')
        class WsController:
            @MCPTool.endpoint()
            @WS('/ws')
            async def ws(self, websocket: WebSocket):
                await websocket.accept()
                await websocket.send_json({'ok': True})
                await websocket.close()

    app, _ = provide_app(controllers=[WsController])
    with TestClient(app).websocket_connect('/unit-core-mcp-ws/ws') as websocket:
        assert websocket.receive_json() == {'ok': True}
