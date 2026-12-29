# use_ws_middleware

声明本层 WebSocket 中间件。快速上手见 [中间件指南](/guide/middleware#websocket-中间件)。

## 签名

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable[[WebSocket], Awaitable[None]]], Any],
    only_message: bool = False,
)
```

## 参数

| 参数           | 类型        | 默认值  | 说明                                                                 |
| -------------- | ----------- | ------- | -------------------------------------------------------------------- |
| `dispatches`   | 中间件函数  | —       | 签名 `async def (websocket, call_next)`；多个时后传入的在外层       |
| `only_message` | `bool`      | `False` | `False`：连接、发送、断开等全部事件；`True`：只有发送消息时进入       |

## 返回值

返回占位对象，只能作为类属性使用；框架在解析类视图时收集并包装 WebSocket 发送方向。多个中间件组成洋葱模型，**后传入的在外层**。

## 示例

```python
from collections.abc import Callable, Coroutine

from fastapi import WebSocket
from fastapi_boot.core import (
    Controller, WS, provide_app, use_ws_middleware,
)


async def ws_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    # 只在服务端发送消息时进入；accept / close 直接放行
    await call_next(websocket)


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)


app = provide_app(controllers=[ChatController])
```

## 实现原理

- `use_ws_middleware` 返回携带 WS 中间件记录的占位对象，只能作为类属性声明；框架解析类视图时收集**本层**记录。
- 连接处理进入本层 endpoint 时，框架逐层包装 `websocket.send`；多个中间件同样后传入的在外层，`await call_next(websocket)` 之前执行发送前逻辑，之后执行发送后逻辑。
- `only_message=True` 时只有 `websocket.send` 事件会进入中间件，`accept`、`close` 等事件直接放行。

## 注意

- 只包装 WebSocket 的**发送方向**（服务端发出的帧），不拦截 `receive_*` 入站消息；入站校验请在 endpoint 循环内自行处理。
- `only_message=False`（默认）时连接（`accept`）、发送消息、断开（`close`）等全部事件都会进入中间件；`only_message=True` 时只有**发送消息**时进入，连接、断开等事件直接放行。
- 仅作用于本层声明过的 WebSocket 接口，与 `use_dep` 一样按层隔离；嵌套 `@Prefix` 块内声明的中间件互不影响。
- 与原生中间件不同：原生中间件通过 `app.add_middleware` 作用于整个 app；`use_ws_middleware` 声明在类属性上，框架解析类视图时收集记录，并在 endpoint 被调用时包装发送方向，只拦截本层接口。
- WebSocket 中间件按连接生效，不按 HTTP 的 `最终路径 + 方法` 精确匹配，因此参数化 WS 路由（如 `/chat/{id}`）也能正常命中，不受 [HTTP 中间件匹配规则](/api/middleware/http#匹配规则) 中动态路径限制的影响。
