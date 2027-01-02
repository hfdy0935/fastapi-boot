# WebSocket（别名 WS）

注册 WebSocket 路由的装饰器，`WS` 是 `WebSocket` 的导出别名。

## 签名

```python
WebSocket(
    path: str = '',
    name: str | None = None,
    dependencies: Sequence[Depends] | None = None,
)
```

## 参数

| 参数           | 类型                          | 默认值   | 说明                               |
| -------------- | ----------------------------- | -------- | ---------------------------------- |
| `path`         | `str`                         | `''`     | WebSocket 路径                     |
| `name`         | `str \| None`                 | `None`   | 路由名称                           |
| `dependencies` | `Sequence[Depends] \| None`    | `None`   | 路由级原生 FastAPI 依赖            |

## 返回值

装饰器返回**原函数**；路由挂在 `provide_app(controllers=[...])` 时注册。

## 示例

### 作为 Controller 方法

```python
from fastapi import WebSocket
from fastapi_boot import Controller, WS, provide_app


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'msg': 'hello'})
        await websocket.close()


app, _ = provide_app(controllers=[ChatController])
```

### 模块顶层函数（单独使用）

```python
from fastapi import WebSocket
from fastapi_boot import WS, provide_app


@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app, _ = provide_app(controllers=[ws_endpoint])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi import WebSocket
from fastapi_boot import Controller, provide_app


@Controller('/chat').websocket('/channel')
async def channel(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app, _ = provide_app(controllers=[channel])
```

最终路径为 `/chat/channel`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 参数只有 `path`、`name`、`dependencies`，不支持 HTTP 路由的通用参数（如 `response_model`、`tags`）。
- WebSocket 中间件在连接处理时包装发送方向，见[中间件](/guide/middleware#websocket-中间件)。
- WS 路由不会注册为 MCP 工具；在 WS 端点上叠加 `MCPTool.endpoint()` 或 `MCPTool.route()` 会产生 `invalid MCP decorator usage` 警告（设计如此）。
