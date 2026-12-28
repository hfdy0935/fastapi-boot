# 中间件

在 `Controller` 或 `@Prefix` 块上声明中间件，只对**本层直接定义**的路由生效。支持 HTTP 与 WebSocket，函数签名与 FastAPI 原生中间件一致。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## HTTP 中间件

必须是异步函数：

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
    _ = use_http_middleware(log_middleware)  # 返回值只是占位符，属性名任意

    @Get()
    def ping(self):
        return 'ok'
```

### 执行顺序：洋葱模型

传入多个中间件时，**后传入的在外层**：

```text
request → m2 前 → m1 前 → endpoint → m1 后 → m2 后 → response
```

### 与原生中间件的区别

|              | 原生中间件                                | `use_http_middleware`                          |
| ------------ | ----------------------------------------- | ---------------------------------------------- |
| 生效范围     | 整个 app，404 等未匹配请求也会经过        | 只拦截本层声明过的接口                         |
| 声明位置     | `app.add_middleware`                      | 类属性                                         |
| 注册时机     | 需要先有 app                              | 写类属性，`provide_app` 时统一挂载             |

全局关注点（CORS、GZip、通用访问日志）直接写在 `provide_app` 返回的 app 上，两者共存、互不冲突：

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## WebSocket 中间件

签名是 `(websocket, call_next)`，通过 `only_message` 控制拦截哪些事件：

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

| `only_message`     | 进入中间件的事件                                                |
| ------------------ | --------------------------------------------------------------- |
| `False`（默认）    | 连接（`accept`）、发送消息、断开（`close`）等全部事件           |
| `True`             | 只有**发送消息**时进入；`accept`、`close` 直接放行              |

> WS 中间件只包裹**发送方向**（服务端发出的帧），不拦截 `receive_*` 入站消息；入站校验请在 endpoint 循环内自行处理。参数化的 WS 路由不受下面 HTTP 匹配限制的影响。

## 作用范围：按层隔离

中间件只作用于**声明所在类直接定义**的接口，与 `use_dep` 一样按层隔离：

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

`/admin/public` 只经过 `check_token`，`/admin/secure/data` 只经过 `check_role`。每层建议只声明一次，多个函数一次传入。

## 匹配规则

层 HTTP 中间件按**最终路径 + 请求方法**精确匹配，且不区分路由属于哪个 Controller。有三个注意点：

1. **带路径参数的路由当前不生效（已知限制）**。例如路由 `/user/{name}`，实际请求 `/user/abc` 时匹配不上，中间件被静默跳过（路由本身正常）；静态路径（如 `/user/all`）正常。

   规避：参数化路由改用 FastAPI 原生的 `dependencies=[Depends(...)]`，或在 app 上注册全局中间件并自行判断路径。该限制已列入[已知限制](/guide/#已知限制与未解决问题)。

2. **重复的 `url + method` 会双重生效**。两个块拼出相同路径时，双方中间件都会执行。请保证同一路径方法只声明一处。

3. **子应用按内部路径匹配**。`app.mount` 挂载的子应用会去掉挂载前缀再匹配，静态路径不受影响；动态路径的限制同样适用。

> 查询字符串不参与匹配。WebSocket 中间件按连接生效，参数化 WS 路由也正常。

## 最佳实践

1. **全局关注点用原生 `app.add_middleware`**（CORS、压缩、请求 ID）；只有按业务域/层隔离的逻辑才用 `use_http_middleware`。
2. 每层只声明一次，多个函数一次传入，注意洋葱顺序（后传在外）。
3. 鉴权优先用 `use_dep` 或原生 `dependencies`（有依赖注入与 OpenAPI 标注）；只有需要改写请求/响应（日志、追踪、统一响应包装）时才用中间件。
4. WebSocket 连接鉴权通常放在 `accept()` 之前或用 `dependencies`；消息处理用 `only_message=True`。
5. 保证路径唯一，避免重复 `url + method` 导致中间件双重执行。

## 下一步

- [公共依赖](/guide/common-dependency)：相同的按层隔离规则
- [子应用](/guide/subapp)：多应用挂载与路径匹配
- [所有 API](/api/#中间件)：`use_http_middleware`、`use_ws_middleware` 参数
