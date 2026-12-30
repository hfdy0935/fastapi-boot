from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx import Response, AsyncClient
import pytest


def test_cbv(test_app1_client: TestClient):
    resp: Response = test_app1_client.get('/cbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'cbv_get'}

    resp: Response = test_app1_client.get('/cbv/multi')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'multi_method'}

    resp: Response = test_app1_client.post('/cbv/multi')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'multi_method'}

    resp: Response = test_app1_client.post(
        '/cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7'
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'cbv_prefix_post',
    }

    # HEAD 路由无响应体
    resp = test_app1_client.head('/cbv/head')
    assert resp.status_code == 200
    assert resp.content == b''

    resp = test_app1_client.patch('/cbv/patch')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'patch'}

    resp = test_app1_client.options('/cbv/options')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'options'}

    resp = test_app1_client.request('TRACE', '/cbv/trace')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'trace'}


@pytest.mark.asyncio
async def test_fbv(test_app1_async_client: AsyncClient):
    resp: Response = await test_app1_async_client.get('/bare', params={'q': 'hello'})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 'hello'}}

    resp: Response = await test_app1_async_client.put('/fbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'fbv_put'}

    resp: Response = await test_app1_async_client.get(
        '/mcp1/get', params={'name': 'hello'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {'name': 'hello'},
    }


def test_websocket(app_instance: FastAPI):
    client = TestClient(app_instance)
    with client.websocket_connect('/app1/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
