# WebSocket (alias WS)

Decorator that registers a WebSocket route; `WS` is the exported alias of `WebSocket`.

## Signature

```python
WebSocket(
    path: str = '',
    name: str | None = None,
    dependencies: Sequence[Depends] | None = None,
)
```

## Parameters

| Parameter      | Type                          | Default | Description                          |
| -------------- | ----------------------------- | ------- | ------------------------------------ |
| `path`         | `str`                         | `''`    | WebSocket path                       |
| `name`         | `str \| None`                 | `None`  | Route name                           |
| `dependencies` | `Sequence[Depends] \| None`   | `None`  | Route-level native FastAPI dependencies |

## Return value

The decorator returns the **original function**; routes are registered when passed to `provide_app(controllers=[...])`.

## Example

### Controller endpoint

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

### Standalone top-level function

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

### Chained form (on a Controller instance)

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

The final path is `/chat/channel`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Only `path`, `name` and `dependencies` are accepted; HTTP route parameters such as `response_model` or `tags` are not supported.
- WebSocket middleware wraps the send direction during connection handling — see [Middleware](/en/guide/middleware#websocket-middleware).
- WS routes are not registered as MCP tools; stacking `MCPTool.endpoint()` or `MCPTool.route()` on a WS endpoint emits an `invalid MCP decorator usage` warning by design.
