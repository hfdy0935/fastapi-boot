from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_dependency_injection(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/di/greet', params={'name': 'world'})
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'hello, world / 你好，world / hello/你好',
    }

    resp = await test_app1_async_client.get('/di/greet')
    assert resp.status_code == 422
