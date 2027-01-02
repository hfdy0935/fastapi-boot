# Prefix

Class decorator that divides a `Controller` into isolation blocks, nestable at any depth.

## Signature

```python
Prefix(prefix: str = '')
```

## Parameters

| Parameter | Type  | Default | Description                                                                                  |
| --------- | ----- | ------- | -------------------------------------------------------------------------------------------- |
| `prefix`  | `str` | `''`    | Common path prefix for the block; empty string only isolates configuration without adding a path |

## Return value

A class decorator returning the **original class**; the prefix is recorded so `Controller` can concatenate paths and separate configuration layers during parsing.

## Example

### Basic nesting

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

The final path is `/admin/v1/ping`.

### Layer-isolated configuration

Every block decorated by `@Prefix` is an **independent class**: `use_dep`, middleware and attribute injection collect only the members declared on that layer. Inner and outer layers do not affect each other and configuration is not inherited across layers.

Isolation works **both ways** — declare on the layer that needs it:

| Needed only by one layer | Where to put it | Effect |
| ------------------------ | --------------- | ------ |
| Path-param validation (e.g. `user_id`), auth check | The `@Prefix` block that needs it | Endpoints on that layer get it; endpoints outside the block never parse or validate it |
| Middleware such as response-header rewriting, timing, logging | The `@Prefix` block that needs it | Only intercepts endpoints defined directly on that layer |
| A dependency every outer endpoint needs | The outer Controller class | Outer endpoints get it; inner layers do not inherit it |

Inner layers cannot read outer class attributes; redeclare them inside the block when truly needed.

```python
from collections.abc import Callable
from typing import Annotated

from fastapi import Header, HTTPException, Path, Request, Response
from fastapi_boot import Controller, Get, Prefix, use_dep, use_http_middleware


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
) -> int:
    """Auth check: only endpoints that require login need it"""
    if not authorization:
        raise HTTPException(status_code=401, detail='unauthorized')
    return int(authorization)


def get_user_id(user_id: int = Path(ge=1)) -> int:
    """Path-param validation: only endpoints with user_id need it"""
    return user_id


async def add_timing_header_middleware(request: Request, call_next: Callable):
    """Response-header / timing middleware, only for blocks that need it"""
    response: Response = await call_next(request)
    response.headers['X-Timing'] = '1'
    return response


@Controller('/orders')
class OrderController:
    # List query: no login, no path param, no dependency or middleware on this layer
    @Get('/')
    def list_orders(self):
        return []

    # Write operations: only this block needs the auth check, declared with use_dep inside the block
    @Prefix('/account')
    class Account:
        user_id = use_dep(get_current_user)

        @Get('/mine')
        def my_orders(self):
            return {'user_id': self.user_id}

    # Only these endpoints need user_id path validation + the response-header middleware: a separate layer
    @Prefix()
    class Detail:
        user_id = use_dep(get_user_id)
        _ = use_http_middleware(add_timing_header_middleware)

        @Get('/{user_id}')
        def get_order(self):
            return {'user_id': self.user_id}

        # Another endpoint on the same layer: shares this layer's user_id path-param validation
        @Get('/{user_id}/items')
        def list_order_items(self):
            return {'user_id': self.user_id}
```

- `GET /orders/`: no login check, no path param, no response-header middleware.
- `GET /orders/account/mine`: requires `Authorization`; returns 401 when missing.
- `GET /orders/{user_id}`: validates the `user_id` path param (422 when invalid); the response carries `X-Timing`.
- `GET /orders/{user_id}/items`: shares the same `user_id` validation declared on this layer.
- The reverse works as well: declare auth on the outer Controller and wrap only the few public endpoints in an empty `@Prefix()` block; they are unaffected.

A dependency function may use `Request`, `Depends`, `Header`, `Query`, `Path` — layer isolation does not depend on how the dependency is declared.

## Notes

- Paths concatenate directly: the final path is `/admin/v1/ping`.
- `use_dep`, middleware and attribute injection are scoped to the layer where declared: sink what only inner endpoints need into a `@Prefix` block, and keep what outer endpoints need on the Controller class; inner layers cannot access outer Controller attributes and must redeclare them (see [Layer-isolated configuration](#layer-isolated-configuration)).
- A no-arg `@Prefix()` only isolates dependencies/middleware/injection without adding a path.
- A Controller `prefix` ending in `/` makes Controller construction fail (rejected by Starlette).
- An empty Controller prefix (`''`) combined with an empty endpoint path (`''`) is rejected by FastAPI: prefix and path cannot both be empty.
- Duplicate `url + method` declarations keep the first registered route active, and layer middleware stacks on all duplicate routes; avoid them.
