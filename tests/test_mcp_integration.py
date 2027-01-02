import httpx2
from httpx import AsyncClient
from fastmcp import Client
from fastmcp.client.transports import StreamableHttpTransport
import pytest


def _app1_modules():
    """conftest 已经导入过 fixture.app 的那个 app1（与测试用的是同一个）。"""
    import app1.app as app1_module

    return app1_module


def _app1_tools(tools):
    return {tool.name: tool for tool in tools}


def _app1_mcp_client():
    """通过真实 MCP 传输（StreamableHttpTransport）连到 app1 的 /mcp。"""
    app1 = _app1_modules().app

    def http_client_factory(**kwargs):
        return httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app=app1),
            base_url='http://localhost',
            **kwargs,
        )

    transport = StreamableHttpTransport(
        'http://localhost/mcp', httpx_client_factory=http_client_factory
    )

    return app1.router.lifespan_context(app1), Client(transport)


@pytest.mark.asyncio
async def test_mcp_examples_all_tools_callable_via_mcp_client():
    """api_showcase/fixture 里的 MCP 工具都通过 MCP 客户端调用：endpoint、route、
    原生 @mcp.tool 三种来源都覆盖；以 use_dep(Request) 的 endpoint 工具预期报错。"""
    lifespan, client = _app1_mcp_client()
    async with lifespan:
        async with client as mcp_client:
            tools = _app1_tools(await mcp_client.list_tools())
            assert set(tools) == {
                'cbv_endpoint',
                'endpoint_request_dep',
                'tool_name',
                'fbv_endpoint',
                'get_user',
                'route_mode_mcp_route_get',
                'route_request_dep_mcp_route_request_dep_get',
                'new_tool_name_for_toute_mcp_tool_type',
                'fbv_route_mcp_fbv_route_get',
            }

            # endpoint 顶层全量参数（tool_name）的 output_schema 里 'aaa' 写了
            # 'required': False，不是合法 JSON Schema，MCP 客户端调用该工具会校验失败
            # （示例参数本身的问题，不是框架问题）；这里只验证 list_tools 能看到它。
            endpoint_tool = tools['tool_name']
            assert endpoint_tool.output_schema == {
                'type': 'object',
                'properties': {
                    'q': {'type': 'integer'},
                    'aaa': {'type': 'string', 'required': False},
                },
            }

            # endpoint 链式 FBV
            result = await mcp_client.call_tool('fbv_endpoint', {'q': 1})
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {'q': 1},
            }

            # endpoint CBV：use_dep 与形参 Depends 双写
            result = await mcp_client.call_tool('cbv_endpoint', {'a': 1, 'b': 'hello'})
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {
                    'a': 1,
                    'b': 'hello',
                    'both': 1,
                    'offset': 1,
                    'scaled': 20,
                    'chained': 100,
                    'user': None,
                },
            }

            # 原生 @mcp.tool
            result = await mcp_client.call_tool(
                'get_user', {'user_id': 'u1', 'position': 'boss'}
            )
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {'id': 'u1', 'position': 'boss'},
            }

            # route CBV
            result = await mcp_client.call_tool(
                'route_mode_mcp_route_get', {'a': 1, 'b': 'hello'}
            )
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {
                    'a': 1,
                    'b': 'hello',
                    'both': 1,
                    'offset': 1,
                    'scaled': 20,
                    'chained': 100,
                    'user': None,
                },
            }

            # route + use_dep(Request)：route 侧正常
            result = await mcp_client.call_tool(
                'route_request_dep_mcp_route_request_dep_get', {}
            )
            assert result.structured_content['data']['ua'].startswith('python-httpx')

            # route 顶层全量参数
            result = await mcp_client.call_tool(
                'new_tool_name_for_toute_mcp_tool_type', {'q': 1}
            )
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {'q': 1},
            }

            # route 链式 FBV
            result = await mcp_client.call_tool('fbv_route_mcp_fbv_route_get', {'q': 1})
            assert result.structured_content == {
                'code': 200,
                'msg': '请求成功',
                'data': {'q': 1},
            }

            # endpoint + use_dep(Request)：endpoint 侧无法解析，预期报错
            with pytest.raises(Exception, match='Error calling tool'):
                await mcp_client.call_tool('endpoint_request_dep', {})


@pytest.mark.asyncio
async def test_mcp_example_tool_metadata_matches_decorator_config():
    """api_showcase/fixture 里 MCPTool 全量参数确实写进了注册的 MCP 工具。"""
    tools = _app1_tools(await _app1_modules().mcp.list_tools())

    endpoint_tool = tools['tool_name']
    assert endpoint_tool.title == 'tool_title'
    assert endpoint_tool.description == 'tool_description'
    assert endpoint_tool.tags == {'tool'}
    assert endpoint_tool.version == '0.0.1'
    assert endpoint_tool.meta['ui'] is True
    assert endpoint_tool.meta['自定义字段'] == '自定义值'
    assert endpoint_tool.output_schema == {
        'type': 'object',
        'properties': {
            'q': {'type': 'integer'},
            'aaa': {'type': 'string', 'required': False},
        },
    }

    route_tool = tools['new_tool_name_for_toute_mcp_tool_type']
    assert route_tool.title == 'title1'
    assert route_tool.description == 'desc1'
    assert route_tool.tags == {'123', '321'}
    assert route_tool.version == '0.0.1'
    assert route_tool.meta['111'] == '222'
    assert route_tool.output_schema is None

    default_tool = tools['fbv_route_mcp_fbv_route_get']
    assert default_tool.description == '链式 FBV + route 模式。'
    assert 'fastmcp' in default_tool.meta


@pytest.mark.asyncio
async def test_mcp_examples(test_app1_async_client: AsyncClient):
    """HTTP 路由回归：@MCPTool 装饰的接口 HTTP 侧仍然正常返回（不走 MCP 传输）。"""
    resp = await test_app1_async_client.get(
        '/mcp/endpoint', params={'a': 1, 'b': 'hello', 'both': 1}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'a': 1,
            'b': 'hello',
            'both': 1,
            'offset': 1,
            'scaled': 20,
            'chained': 100,
            'user': None,
        },
    }

    resp = await test_app1_async_client.get('/mcp-bare', params={'q': 1})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 1}}

    resp = await test_app1_async_client.get(
        '/mcp/route', params={'a': 1, 'b': 'hello', 'both': 1}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'a': 1,
            'b': 'hello',
            'both': 1,
            'offset': 1,
            'scaled': 20,
            'chained': 100,
            'user': None,
        },
    }

    resp = await test_app1_async_client.get('/mcp-bare-route', params={'q': 1})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 1}}
