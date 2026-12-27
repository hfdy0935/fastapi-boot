# 中间件

中间件声明在 Controller 或 `@Prefix` 块上，只对作用范围内的路由进行匹配并生效。

## HTTP 中间件

签名与 Starlette 一致：`(request, call_next)`。

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_http_middleware


async def log_middleware(request: Request, call_next: Callable):
    print('请求前:', request.url.path)
    response = await call_next(request)
    print('请求后:', response.status_code)
    return response


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(log_middleware)

    @Get()
    def ping(self):
        return 'ok'
```

传入多个中间件时是洋葱模型，但**后传入的在外层**：`use_http_middleware(m1, m2)` 的执行顺序是 `m2 前 → m1 前 → endpoint → m1 后 → m2 后`。WebSocket 中间件同理。

与 FastAPI 原生中间件的关系：底层就是 `app.middleware('http')`，签名、执行位置、洋葱顺序都一致，可以当成「按声明位置自动收窄范围」的原生中间件。区别只有两点：

- **范围**：原生中间件对整个 app 生效，404 也会经过；这里只拦截声明所在类直接定义的 endpoint。两者可以共存，CORS、GZip 这类全局中间件照样在 `provide_app` 返回的 app 上 `add_middleware`。
- **注册时机**：原生要求 `app` 已存在且尚未启动，这里只写类属性，等 `provide_app` 时统一挂载。

## WebSocket 中间件

签名是 `(websocket, call_next)`。`only_message` 控制拦截粒度：

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('连接前校验')
    await call_next(websocket)
    print('连接结束')


@Controller('/chat')
class ChatController:
    # only_message=False 时，连接、断开等事件也会进入中间件
    # only_message=True 时，只有收到消息才拦截
    _ = use_ws_middleware(auth_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

## 作用范围

中间件只作用于**声明所在类直接定义**的 endpoint，和 `use_dep` 一样按层隔离：

```python
@Controller('/admin')
class AdminController:
    _ = use_http_middleware(check_token)       # 只拦本层直接定义的接口

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)    # 只拦本块内的接口

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` 只经过 `check_token`，`/admin/secure/data` 只经过 `check_role`：外层 Controller 的中间件不会进入 `@Prefix` 块，块内的也不会影响外层和更深的块，需要时在对应层重新声明。

匹配只看**最终路径 + 请求方法**，不看这条路由属于哪个 Controller：如果两个 Controller（或 Controller 与 `@Prefix` 块）拼出了相同的 url + method，双方的中间件都会生效。所以需要你自己保证同一条 url + method 只出现在一处。
