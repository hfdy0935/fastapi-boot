# Middleware

Middleware declared on a `Controller` or `@Prefix` block only applies to routes **defined directly on that layer**.

> Examples in this chapter omit the `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## HTTP Middleware

The signature matches native Starlette / FastAPI middleware and must be an async function:

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_http_middleware


async def log_middleware(request: Request, call_next: Callable):
    print('before request:', request.url.path)
    response = await call_next(request)
    print('after request:', response.status_code)
    return response


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(log_middleware)  # the value is just a placeholder; the attribute name is arbitrary

    @Get()
    def ping(self):
        return 'ok'
```

### Execution Order

With multiple middleware, the onion model applies: **later arguments wrap the outer layers**:

```python
use_http_middleware(m1, m2)
# m2 before → m1 before → endpoint → m1 after → m2 after
```

WebSocket middleware order follows the same rule.

### Relationship to Native Middleware

`use_http_middleware` is built on `app.middleware('http')`, with identical signature, execution position, and onion order. The only differences are scope and registration:

|                        | Native middleware                                  | `use_http_middleware`                                          |
| ---------------------- | ------------------------------------------------- | -------------------------------------------------------------- |
| Scope                  | The whole app; every request including 404 passes | Only endpoints defined directly on this layer (matched by url + method) |
| Declaration            | `app.middleware(...)` / `add_middleware`          | Class attribute                                                |
| Registration timing    | Needs an existing, not-yet-started `app`          | Written as a class attribute; mounted uniformly in `provide_app` |

Global middleware (CORS, GZip, etc.) is still added to the app returned by `provide_app`, and both can coexist:

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## WebSocket Middleware

The signature is `(websocket, call_next)`, and `only_message` controls which events are intercepted:

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('validate before message send')
    await call_next(websocket)
    print('after message send')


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

| `only_message`    | Events entering the middleware                                                        |
| ----------------- | ------------------------------------------------------------------------------------- |
| `False` (default) | All events: connect (`accept`), send message, disconnect (`close`), etc.              |
| `True`            | Only when sending a message; `accept`, `close`, etc. pass through directly           |

## Scope

Middleware only applies to endpoints **defined directly on the declaring class**, and is isolated per layer just like `use_dep`:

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
    _ = use_http_middleware(check_token)   # only intercepts endpoints defined on this layer

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)  # only intercepts endpoints inside this block

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` passes only through `check_token`, while `/admin/secure/data` passes only through `check_role`. Middleware on the outer Controller never enters a `@Prefix` block, and block-level middleware never affects outer or deeper blocks; redeclare on the corresponding layer when needed.

Declaring `use_http_middleware` multiple times on the same layer applies all of them to every endpoint on that layer, equivalent to passing them all at once, so one declaration per layer is recommended.

## Matching Rules

Matching considers only the **final path + request method**, not which Controller owns the route: if two Controllers (or a Controller and a `@Prefix` block) produce the same url + method, both sets of middleware apply. You are therefore responsible for keeping a given url + method defined in only one place.

Middleware inside a sub-application (`mount`) matches against the sub-app's internal path; the mount prefix does not affect matching. See [Sub-applications](/en/guide/subapp).

## Next Steps

- [Common Dependencies](/en/guide/common-dependency): the same per-layer isolation rules as middleware
- [Sub-applications](/en/guide/subapp): mounting multiple apps and sharing dependencies
- [All API](/en/api/#middleware): `use_http_middleware` and `use_ws_middleware` parameters
