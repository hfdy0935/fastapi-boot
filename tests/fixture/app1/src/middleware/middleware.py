from collections.abc import Callable, Coroutine
from typing import Any
from fastapi import Request, Response, WebSocket
from shared import MiddlewareCounter


async def counter_plus_one_http_middleware1(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 1
    print('mid1 before')
    response = await call_next(request)
    print('mid1 after')
    return response


async def counter_plus_one_http_middleware2(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 1
    print('mid2 before')
    response = await call_next(request)
    print('mid2 after')
    return response


async def scoped_http_middleware(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 10
    print('scoped mid before')
    response = await call_next(request)
    print('scoped mid after')
    return response


async def counter_minus_one_websocket_middleware(
    ws: WebSocket, call_next: Callable[[WebSocket], Coroutine[Any, Any, None]]
) -> None:
    MiddlewareCounter.count -= 1
    await call_next(ws)


async def counter_minus_two_websocket_middleware(
    ws: WebSocket, call_next: Callable[[WebSocket], Coroutine[Any, Any, None]]
) -> None:
    MiddlewareCounter.count -= 2
    await call_next(ws)


async def scoped_websocket_middleware(
    ws: WebSocket, call_next: Callable[[WebSocket], Coroutine[Any, Any, None]]
) -> None:
    MiddlewareCounter.count += 100
    await call_next(ws)


async def global_http_middleware(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 1000
    return await call_next(request)


class NativeMiddleware:
    """原生 app.add_middleware 的中间件：作用于整个 app"""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] == 'http' and scope['path'].startswith('/app1/middleware'):
            MiddlewareCounter.count += 1000
        await self.app(scope, receive, send)
