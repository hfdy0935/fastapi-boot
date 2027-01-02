from fastapi.testclient import TestClient
from httpx import AsyncClient
import pytest

from shared import MiddlewareCounter


@pytest.mark.asyncio
async def test_middleware_all(
    test_app1_client: TestClient, test_app1_async_client: AsyncClient
):
    init_count = MiddlewareCounter.count

    # local http middleware*2 + 原生 NativeMiddleware 的 +1000（作用于 /app1/middleware）
    resp = await test_app1_async_client.get('/middleware/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'ok'}
    assert MiddlewareCounter.count == init_count + 1002
    init_count = MiddlewareCounter.count

    # @Prefix 块内中间件只作用于本层，不受外层中间件影响
    resp = await test_app1_async_client.get('/middleware/scoped/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'scoped ok'}
    assert MiddlewareCounter.count == init_count + 1010
    init_count = MiddlewareCounter.count

    # websocket middleware：按事件触发（accept/send/close），两条 WS 中间件记录
    # ws_middlewares(only_message=True) 与 ws_middlewares_all(only_message=False) 共同参与
    with test_app1_client.websocket_connect('/app1/middleware/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
        assert MiddlewareCounter.count == init_count - 4
        init_count = MiddlewareCounter.count

    # @Prefix 块内多个 WS 中间件按洋葱顺序叠加（-1、-2 → -3），与外层隔离
    with test_app1_client.websocket_connect(
        '/app1/middleware/scoped/websocket'
    ) as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "scoped ws"}
        assert MiddlewareCounter.count == init_count - 3
        init_count = MiddlewareCounter.count

    # Prefix 内未声明 HTTP 中间件的参数化 HTTP 路由，只命中原生 NativeMiddleware 的 +1000
    resp = await test_app1_async_client.get('/middleware/no-mw/item/1')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '1'}
    assert MiddlewareCounter.count == init_count + 1000
    init_count = MiddlewareCounter.count
