from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_mcp_examples(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/mcp/greet', params={'name': 'world'})
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'hello world',
    }

    resp = await test_app1_async_client.get('/mcp/greet')
    assert resp.status_code == 422

    resp = await test_app1_async_client.get('/mcp/echo/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {'text': 'hello'},
    }

    resp = await test_app1_async_client.get('/mcp-bare', params={'q': 'hello'})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 'hello'}}

    resp = await test_app1_async_client.get('/mcp-fbv/get')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'mcp_fbv_get',
    }
