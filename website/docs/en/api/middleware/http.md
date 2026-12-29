# use_http_middleware

Declares layer-scoped HTTP middleware; it only applies to endpoints on the same layer. See the [Middleware guide](/en/guide/middleware#http-middleware) for a quick start.

## Signature

```python
use_http_middleware(
    *dispatches: Callable[[Request, Callable[[Request], Awaitable[Response]]], Any]
)
```

## Parameters

| Parameter   | Type           | Description                                                                                  |
| ----------- | -------------- | -------------------------------------------------------------------------------------------- |
| `dispatches` | Middleware fn | `async def (request, call_next)`; must be async; multiple functions accepted                |

## Return value

A placeholder meant to be used only as a class attribute (usually named `_`); the framework collects the layer's middleware records while parsing the class view. Multiple middleware form an onion model; **later arguments are outer**.

## Example

Print one line before and after `await call_next(request)` to observe the execution order:

```python
from collections.abc import Callable

from fastapi import Request
from fastapi_boot.core import (
    Controller, Get, provide_app, use_http_middleware,
)


async def mw_1(request: Request, call_next: Callable):
    print('mw1 before')
    resp = await call_next(request)  # hands off to the inner middleware / endpoint
    print('mw1 after')
    return resp


async def mw_2(request: Request, call_next: Callable):
    print('mw2 before')
    resp = await call_next(request)
    print('mw2 after')
    return resp


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(mw_1, mw_2)  # mw_2, passed later, is outer

    @Get()
    def ping(self):
        print('endpoint')
        return 'ok'


app = provide_app(controllers=[MiddlewareController])
```

After one `GET /middleware` request, the console prints:

```text
mw2 before
mw1 before
endpoint
mw1 after
mw2 after
```

## Execution order: onion model

With multiple middleware, **later arguments are outer**:

```text
request → m2 before → m1 before → endpoint → m1 after → m2 after → response
```

The middleware form an onion; each one hands control to the next layer at `await call_next(request)`:

```text
request
  └─ mw2 before        # before await: reverse registration order (later args enter first)
      └─ mw1 before
          └─ endpoint
      mw1 after        # after await: registration order (inner returns first, outer wraps up last)
  └─ mw2 after
response
```

- **Before `await`** (request inbound): later arguments run first, i.e. `mw_2 → mw_1`.
- **After `await`** (response outbound): the order reverses to `mw_1 → mw_2`, and `resp` is the response produced by the inner layer.

Keep pre-request work (auth, start-time logging) before `await`, and post-response work (logging, response wrapping) after it.

## How it works

- `use_http_middleware` returns a placeholder carrying a middleware record and is only used as a class attribute; while parsing the class view the framework collects **this layer's** records and records the `(final path, request method)` of endpoints defined directly on this layer.
- In `provide_app`, records are mounted on the app per layer: each layer with middleware registers one `app.middleware('http')` wrapper. On each request the wrapper strips `root_path`, matches `(path, method)` exactly, and passes through when nothing matches.
- On a match, `call_next` is wrapped layer by layer in argument order, so later arguments sit on the outside and form the onion model.

## Relation to native middleware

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

## Layer scope

Middleware applies only to endpoints **defined directly on the declaring class**, with the same layer isolation as `use_dep`: middleware on the Controller layer does not intercept endpoints defined inside a nested `@Prefix` block, and middleware declared in a `@Prefix` block only intercepts endpoints defined directly in that block. Declare once per layer and pass multiple functions together. See [Middleware guide: layer scope](/en/guide/middleware#layer-scope) for a full example.

## Matching rules

Layer HTTP middleware matches by **final path + request method** exactly, regardless of which Controller owns the route. Three details:

1. **Routes with path parameters currently do not match (known limitation).** For a route like `/user/{name}`, a request to `/user/abc` does not match, and the middleware is silently skipped (the route itself works normally); static paths (e.g. `/user/all`) work.

   Workaround: use native `dependencies=[Depends(...)]` for parameterized routes, or register global middleware on the app and decide by path yourself.

2. **Duplicate `url + method` stacks both sides.** When two blocks resolve to the same path, both middleware sets execute. Keep each path + method declared in only one place.

3. **Sub-applications match on internal paths.** For sub-apps mounted via `app.mount`, the mount prefix is stripped before matching, so static paths are unaffected; the dynamic-path limitation applies equally.

> Query strings are not part of matching. WebSocket middleware works per connection, and parameterized WS routes work fine — see [use_ws_middleware](/en/api/middleware/ws#notes).

## Notes

- Applies only to endpoints declared on this layer, matched by final path and method; for global middleware use `app.add_middleware` directly.
- Dynamic paths (`{param}`) do not match; duplicate `url + method` stacks middleware. See [matching rules](#matching-rules) above.
- WebSocket middleware uses `use_ws_middleware` and wraps only the send direction; see [use_ws_middleware](/en/api/middleware/ws).
