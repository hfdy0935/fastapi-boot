# use_ws_middleware

Declares layer-scoped WebSocket middleware. See the [Middleware guide](/en/guide/middleware#websocket-middleware) for a quick start.

## Signature

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable[[WebSocket], Awaitable[None]]], Any],
    only_message: bool = False,
)
```

## Parameters

| Parameter      | Type        | Default | Description                                                                                       |
| -------------- | ----------- | ------- | ------------------------------------------------------------------------------------------------- |
| `dispatches`   | Middleware fn | —     | `async def (websocket, call_next)`; later arguments are outer                                    |
| `only_message` | `bool`      | `False` | `False`: connect/send/close events; `True`: only message sending                                  |

## Return value

A placeholder meant to be used only as a class attribute; while parsing the class view the framework collects it and wraps the WebSocket send direction. Multiple middleware form an onion model; **later arguments are outer**.

## Example

```python
from collections.abc import Callable, Coroutine

from fastapi import WebSocket
from fastapi_boot.core import (
    Controller, WS, provide_app, use_ws_middleware,
)


async def ws_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    # Entered only when the server sends a message; accept / close pass through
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

## How it works

- `use_ws_middleware` returns a placeholder carrying a WS middleware record and is only used as a class attribute; while parsing the class view the framework collects **this layer's** records.
- When connection handling enters an endpoint on this layer, the framework wraps `websocket.send` layer by layer; multiple middleware still have later arguments on the outside, running pre-send logic before `await call_next(websocket)` and post-send logic after it.
- With `only_message=True`, only `websocket.send` events enter the middleware; `accept`, `close` and other events pass through directly.

## Notes

- Wraps only the WebSocket **send direction** (frames the server emits) and does not intercept inbound `receive_*` messages — handle inbound validation inside the endpoint loop.
- With `only_message=False` (default), all events enter the middleware: connect (`accept`), send message, disconnect (`close`); with `only_message=True`, only **message sending** enters, while connect/disconnect events pass through directly.
- Applies only to WebSocket endpoints declared on this layer, with the same layer isolation as `use_dep`; middleware declared in a nested `@Prefix` block does not affect other layers.
- Unlike native middleware: native middleware applies to the whole app via `app.add_middleware`; `use_ws_middleware` is declared as a class attribute, collected while parsing the class view, and wraps the send direction when the endpoint is called, intercepting only endpoints on this layer.
- WebSocket middleware works per connection rather than matching HTTP `final path + method` exactly, so parameterized WS routes (e.g. `/chat/{id}`) work fine and are not affected by the dynamic-path limitation in [HTTP middleware matching rules](/en/api/middleware/http#matching-rules).
