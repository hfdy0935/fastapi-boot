# 中间件

在 `Controller` 或 `@Prefix` 块上声明中间件，只对**本层直接定义**的路由生效。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## HTTP 中间件

签名与 Starlette / FastAPI 原生中间件一致，必须是异步函数：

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
    _ = use_http_middleware(log_middleware)  # 返回值只是占位，属性名任意

    @Get()
    def ping(self):
        return 'ok'
```

### 执行顺序

传入多个中间件时是洋葱模型，**后传入的在外层**：

```python
use_http_middleware(m1, m2)
# m2 前 → m1 前 → endpoint → m1 后 → m2 后
```

WebSocket 中间件的顺序同理。

### 与原生中间件的关系

`use_http_middleware` 底层就是 `app.middleware('http')`，签名、执行位置、洋葱顺序与原生中间件完全一致，区别只有范围和注册方式：

|              | 原生中间件                             | `use_http_middleware`                          |
| ------------ | -------------------------------------- | ---------------------------------------------- |
| 生效范围     | 整个 app，404 等所有请求都会经过       | 只拦截本层直接定义的 endpoint（按 url + method 匹配） |
| 声明位置     | `app.middleware(...)` / `add_middleware` | 类属性                                         |
| 注册时机     | 需要先有 `app`，且未启动               | 写类属性，`provide_app` 时统一挂载             |

因此全局中间件（CORS、GZip 等）照常写在 `provide_app` 返回的 app 上，两者可以共存：

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## WebSocket 中间件

签名是 `(websocket, call_next)`，`only_message` 控制拦截哪些事件：

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('消息发送前校验')
    await call_next(websocket)
    print('消息发送后')


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(auth_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

| `only_message`     | 进入中间件的事件                                       |
| ------------------ | ------------------------------------------------------ |
| `False`（默认）    | 连接（`accept`）、发送消息、断开（`close`）等全部事件  |
| `True`             | 只有发送消息时进入，`accept`、`close` 等事件直接放行   |

## 作用范围

中间件只作用于**声明所在类直接定义**的 endpoint，与 `use_dep` 一样按层隔离：

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, Prefix, use_http_middleware


async def check_token(request: Request, call_next: Callable):
    return await call_next(request)


async def check_role(request: Request, call_next: Callable):
    return await call_next(request)


@Controller('/admin')
class AdminController:
    _ = use_http_middleware(check_token)   # 只拦本层直接定义的接口

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)  # 只拦本块内的接口

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` 只经过 `check_token`，`/admin/secure/data` 只经过 `check_role`：外层 Controller 的中间件不会进入 `@Prefix` 块，块内的也不会影响外层和更深的块，需要时在对应层重新声明。

同一层声明多次 `use_http_middleware` 时，所有中间件都会作用于本层全部 endpoint，效果与一次传入相同，因此建议每层只声明一次。

## 匹配规则

匹配只看**最终路径 + 请求方法**，不看这条路由属于哪个 Controller：如果两个 Controller（或 Controller 与 `@Prefix` 块）拼出了相同的 url + method，双方的中间件都会生效。所以需要你自己保证同一条 url + method 只出现在一处。

子应用（`mount`）内的中间件按子应用内部路径匹配，挂载前缀不会影响匹配，见[子应用](/guide/subapp)。

## 下一步

- [公共依赖](/guide/common-dependency)：与中间件相同的按层隔离规则
- [子应用](/guide/subapp)：多应用挂载与依赖共享
- [所有 API](/api/#中间件)：`use_http_middleware`、`use_ws_middleware` 参数
