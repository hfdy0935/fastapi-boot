from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_use_dep_path_validation(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/items/1')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '苹果'}

    resp = await test_app1_async_client.get('/items/99')
    assert resp.status_code == 404
    assert resp.json() == {'detail': 'Item Not Found'}

    resp = await test_app1_async_client.get('/items/abc')
    assert resp.status_code == 422
