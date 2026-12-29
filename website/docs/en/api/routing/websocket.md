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

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/chat').websocket('/channel')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. WebSocket accepts only `path`, `name` and `dependencies`; HTTP route parameters are not supported.

## Example

### Controller endpoint

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, provide_app


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'msg': 'hello'})
        await websocket.close()


app = provide_app(controllers=[ChatController])
```

### Standalone top-level function

```python
from fastapi import WebSocket
from fastapi_boot.core import WS, provide_app


@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[ws_endpoint])
```

### Chained form (on a Controller instance)

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, provide_app


@Controller('/chat').websocket('/channel')
async def channel(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[channel])
```

The final path is `/chat/channel`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Only `path`, `name` and `dependencies` are accepted; HTTP route parameters such as `response_model` or `tags` are not supported.
- WebSocket middleware wraps the send direction during connection handling — see [Middleware](/en/guide/middleware#websocket-middleware).
- WS routes are not registered as MCP tools; stacking `MCPTool` on a WS endpoint emits an `invalid MCP decorator usage` warning by design.
