import time
from collections.abc import Callable, Coroutine
from typing import Any

from fastapi import Request, Response


async def request_log_middleware(
    request: Request,
    call_next: Callable[[Request], Coroutine[Any, Any, Response]],
) -> Response:
    """记录请求方法、路径、状态码与耗时，并回写耗时响应头"""
    start = time.perf_counter()
    response = await call_next(request)
    cost_ms = (time.perf_counter() - start) * 1000
    print(
        f'{request.method} {request.url.path} -> '
        f'{response.status_code} ({cost_ms:.1f}ms)'
    )
    response.headers['X-Request-Duration-Ms'] = f'{cost_ms:.1f}'
    return response
