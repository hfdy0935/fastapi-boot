from fastapi.testclient import TestClient
from httpx import AsyncClient
import pytest

from src.test_project.shared import MiddlewareCounter


@pytest.mark.asyncio
async def test_middleware_local(
    test_app1_client: TestClient, test_app1_async_client: AsyncClient
):
    init_count = MiddlewareCounter.count

    # local http middleware*2
    resp = await test_app1_async_client.get('/middleware/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'ok'}
    assert MiddlewareCounter.count == init_count + 2  # 两次local
    init_count = MiddlewareCounter.count

    # @Prefix 块内中间件只作用于本层，不受外层中间件影响
    resp = await test_app1_async_client.get('/middleware/scoped/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'scoped ok'}
    assert MiddlewareCounter.count == init_count + 10
    init_count = MiddlewareCounter.count

    # websocket middleware
    #  /app1不能少
    with test_app1_client.websocket_connect('/app1/middleware/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
        assert MiddlewareCounter.count == init_count - 1
        init_count = MiddlewareCounter.count
