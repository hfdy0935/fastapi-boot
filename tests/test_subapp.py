from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_middleware_subapp(
    test_app1_async_client: AsyncClient, test_app2_async_client: AsyncClient
):
    resp = await test_app1_async_client.get('/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'world from subapp1',
    }

    resp = await test_app2_async_client.get('/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'world from subapp2',
    }

    resp = await test_app2_async_client.get(
        '/user/u1', params={'position': 'developer'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'id': 'u1',
            'name': '张三',
            'gender': '男',
            'position': 'developer',
            'department': '平台研发',
            'level': 1,
        },
    }

    resp = await test_app2_async_client.get('/user/u1')
    assert resp.status_code == 422

    resp = await test_app2_async_client.get(
        '/mcp/user/u1', params={'position': 'developer'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'id': 'u1',
            'name': '张三',
            'gender': '男',
            'position': 'developer',
            'department': '平台研发',
            'level': 1,
        },
    }
