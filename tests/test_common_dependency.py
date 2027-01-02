from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_use_dep_path_validation(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/items/1')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '苹果'}

    resp = await test_app1_async_client.get('/items/99')
    assert resp.status_code == 404
    assert resp.json() == {'detail': '物品不存在'}

    resp = await test_app1_async_client.get('/items/abc')
    assert resp.status_code == 422

    # 更新物品名：走请求体，不受外层 use_dep 路径校验影响
    resp = await test_app1_async_client.put(
        '/items', json={'item_id': 1, 'name': '橙子'}
    )
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '橙子'}

    assert (await test_app1_async_client.get('/items/1')).json() == {
        'code': 200,
        'msg': '请求成功',
        'data': '橙子',
    }

    # use_dep 依赖函数之间可以互相依赖
    resp = await test_app1_async_client.get('/items/composed/1')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '橙子'}
