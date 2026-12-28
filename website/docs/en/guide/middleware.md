# Middleware

Declare middleware on a `Controller` or `@Prefix` block and it applies only to **routes defined directly on that layer**. Both HTTP and WebSocket middleware are supported, with signatures matching FastAPI.

> Examples omit `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## HTTP middleware

It must be an async function:

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_http_middleware


async def log_middleware(request: Request, call_next: Callable):
    print('before:', request.url.path)
    response = await call_next(request)
    print('after:', response.status_code)
    return response


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(log_middleware)  # return value is just a placeholder; the attribute name is arbitrary

    @Get()
    def ping(self):
        return 'ok'
```

### Execution order: onion model

With multiple middleware, **later arguments are outer**:

```text
request → m2 before → m1 before → endpoint → m1 after → m2 after → response
```

### Relation to native middleware

|                  | Native middleware                             | `use_http_middleware`                          |
| ---------------- | --------------------------------------------- | ---------------------------------------------- |
| Scope            | Whole app; even unmatched requests like 404 pass through | Only endpoints declared for this layer        |
| Declaration      | `app.add_middleware`                          | Class attribute                                 |
| Timing           | Needs the app first                           | Written as a class attribute; mounted in `provide_app` |

Global concerns (CORS, GZip, general access logs) go directly on the app returned by `provide_app`; the two coexist without conflict:

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## WebSocket middleware

The signature is `(websocket, call_next)`; `only_message` selects which events are intercepted:

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('check before message send')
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

| `only_message`    | Events entering the middleware                                                          |
| ----------------- | --------------------------------------------------------------------------------------- |
| `False` (default)  | All events: connect (`accept`), send message, disconnect (`close`)                      |
| `True`            | Only message sending; `accept` and `close` pass through directly                       |

> WS middleware wraps only the **send direction** (frames the server emits); inbound `receive_*` messages are not intercepted — handle inbound validation inside the endpoint loop. Parameterized WS routes are unaffected by the HTTP matching limitation below.

## Layer scope

Middleware applies only to endpoints **defined directly on the declaring class**, with the same layer isolation as `use_dep`:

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
    _ = use_http_middleware(check_token)   # only routes defined directly on this layer

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)  # only routes inside this block

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` passes only through `check_token`, and `/admin/secure/data` only through `check_role`. Declare once per layer and pass multiple functions together where possible.

## Matching rules

Layer HTTP middleware matches by **final path + request method** exactly, regardless of which Controller owns the route. Three details:

1. **Routes with path parameters currently do not match (known limitation).** For a route like `/user/{name}`, a request to `/user/abc` does not match, and the middleware is silently skipped (the route itself works normally); static paths (e.g. `/user/all`) work.

   Workaround: use native `dependencies=[Depends(...)]` for parameterized routes, or register global middleware on the app and decide by path yourself. Tracked in [Known limitations](/en/guide/#known-limitations-and-open-issues).

2. **Duplicate `url + method` stacks both sides.** When two blocks resolve to the same path, both middleware sets execute. Keep each path + method declared in only one place.

3. **Sub-applications match on internal paths.** For sub-apps mounted via `app.mount`, the mount prefix is stripped before matching, so static paths are unaffected; the dynamic-path limitation applies equally.

> Query strings are not part of matching. WebSocket middleware works per connection, and parameterized WS routes work fine.

## Best practices

1. **Use native `app.add_middleware` for global concerns** (CORS, compression, request IDs); use `use_http_middleware` only for business-domain/layer-isolated logic.
2. Declare once per layer and pass all functions together; remember the onion order (later arguments are outer).
3. Prefer `use_dep` or native `dependencies` for auth (dependency injection and OpenAPI annotations); use middleware only when you must rewrite request/response (logging, tracing, unified response envelopes).
4. WebSocket connection auth is usually done before `accept()` or via `dependencies`; use `only_message=True` for message handling.
5. Keep paths unique to avoid double execution from duplicate `url + method`.

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): the same layer isolation rules
- [Sub-applications](/en/guide/subapp): multi-app mounting and path matching
- [All API](/en/api/#middleware): `use_http_middleware` and `use_ws_middleware` reference
