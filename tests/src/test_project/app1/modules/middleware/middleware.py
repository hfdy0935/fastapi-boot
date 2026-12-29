from collections.abc import Callable, Coroutine
from typing import Any
from fastapi import Request, Response, WebSocket
from src.test_project.shared import MiddlewareCounter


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
