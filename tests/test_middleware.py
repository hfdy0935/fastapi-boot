from collections.abc import Callable, Coroutine
from typing import Any

from fastapi import Request, Response
from httpx import ASGITransport, AsyncClient
import pytest

from fastapi_boot import (
    Controller,
    Get,
    Prefix,
    provide_app,
    use_http_middleware,
)


@pytest.mark.asyncio
async def test_http_middleware_order_scope_and_native_isolation():
    """HTTP 中间件的洋葱顺序、Prefix 作用域隔离、原生路由不受影响。
    fixture 只统计计数，看不到 before/after 的执行顺序。"""
    events: list[str] = []

    def make_middleware(name: str):
        async def middleware(
            request: Request,
            call_next: Callable[[Request], Coroutine[Any, Any, Response]],
        ):
            events.append(f'{name}:before')
            response = await call_next(request)
            events.append(f'{name}:after')
            return response

        return middleware

    middleware1 = make_middleware('mw1')
    middleware2 = make_middleware('mw2')
    outer = make_middleware('outer')
    inner = make_middleware('inner')

    @Controller('/unit-mw')
    class MiddlewareController:
        _ = use_http_middleware(middleware1, middleware2)

        @Get('/order')
        def order(self):
            events.append('endpoint')
            return {'ok': True}

    @Controller('/unit-mw-scope')
    class ScopeController:
        _ = use_http_middleware(outer)

        @Get('/outer')
        def outer_endpoint(self):
            events.append('outer-endpoint')
            return {'scope': 'outer'}

        @Prefix('/inner')
        class Inner:
            _ = use_http_middleware(inner)

            @Get('/endpoint')
            def inner_endpoint(self):
                events.append('inner-endpoint')
                return {'scope': 'inner'}

    app, _ = provide_app(controllers=[MiddlewareController, ScopeController])

    @app.get('/unit-native-mw')
    def native_route():
        events.append('native')
        return {'native': True}

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url='http://test') as client:
        # 洋葱模型顺序
        resp = await client.get('/unit-mw/order')
        assert resp.status_code == 200
        assert events == [
            'mw2:before',
            'mw1:before',
            'endpoint',
            'mw1:after',
            'mw2:after',
        ]

        # 原生 FastAPI 路由不受 Controller 层中间件影响
        events.clear()
        resp = await client.get('/unit-native-mw')
        assert resp.status_code == 200
        assert resp.json() == {'native': True}
        assert events == ['native']

        # @Prefix 块内中间件只作用于本层，不受外层中间件影响
        events.clear()
        resp = await client.get('/unit-mw-scope/outer')
        assert resp.status_code == 200
        assert events == ['outer:before', 'outer-endpoint', 'outer:after']

        events.clear()
        resp = await client.get('/unit-mw-scope/inner/endpoint')
        assert resp.status_code == 200
        assert events == ['inner:before', 'inner-endpoint', 'inner:after']
