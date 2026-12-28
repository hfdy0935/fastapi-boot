# Shared Dependencies

Several endpoints in one Controller often share a dependency (auth, pagination, UA, tenant). `use_dep` lifts it to a class attribute: **declare once, use it on every endpoint of that layer**; the value is resolved **per request** and written to `self.<name>`.

Semantically it is equivalent to adding a FastAPI `Depends` to every endpoint of the layer, while keeping endpoint signatures clean.

## Basic usage

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, Post, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/bar1')
    def fn1(self):
        return self.ua

    @Post('/bar2')
    def fn2(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

Key points:

- The attribute name is what you read as `self.ua`; declare multiple, and add a type annotation for docs/type checking.
- Exceptions raised by the dependency (e.g. `HTTPException`) fail the request before the endpoint runs, exactly like native `Depends`.
- Works for both HTTP and WebSocket routes.
- Parameterless dependencies also run on the MCP side; parameterized ones (`Request`/`Path`/`Query`) do not execute on MCP calls — see [MCP dependency behavior](/en/guide/mcp#how-use_dep-dependencies-behave-on-mcp).

## Parameters and lifecycle

`use_dep` mirrors the `Depends` parameters one-to-one:

| Parameter         | Default | Description                                                                                            |
| ----------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `dependency`      | —       | Dependency function                                                                                    |
| `use_cache`       | `True`  | Reuse the result within one request                                                                    |
| `scope`           | `None`  | `yield` lifecycle: `function` / `request` / `lifespan`; `None` keeps FastAPI default; `lifespan` requires `use_cache=True` |
| `max_concurrency` | `None`  | Max concurrent executions; shared across all routes of the layer                                       |

### Cleanup timing for `yield` dependencies

```python
def get_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()
```

- `scope='function'` (default): `finally` runs after each request;
- `scope='request'`: cleanup bound to the request context;
- `scope='lifespan'`: created once for the whole app and cleaned on shutdown; `use_cache=True` is mandatory.

### Caching and concurrency

- With `use_cache=True` (default), within one request multiple endpoints/sub-dependencies referencing the same dependency execute it once.
- `use_cache=False` re-runs it on every injection, useful for freshly-read values.
- `max_concurrency` caps concurrent calls against external resources (connection pools, rate-limited APIs). The limit applies uniformly across the layer's routes.

### Concurrency on the shared instance

A class-based Controller gets **exactly one instance at assembly time**, shared by every request (not one per request). The resolved value is written onto that shared instance before the endpoint runs, which creates a concurrency window:

- A **synchronous** endpoint runs directly in the event-loop thread and never yields, so another request cannot interleave between the write and the read;
- If an **async** endpoint reads `self.xxx` only **after its first `await`**, the request can suspend there while another request overwrites the same instance attribute — you may read the other request's value. Verified with two concurrent requests (`alice` / `bob`) that both awaited `asyncio.sleep(...)` before reading: both saw `bob`.

Mitigations (all verified):

```python
@Get('/me')
async def me(self):
    user = self.user        # capture into a local before the first await
    await some_async_work()
    return {'uid': user.id}  # use only the local from here on
```

1. Capture `self.xxx` into a local variable before the first `await` and use the local afterwards;
2. Use a normal signature parameter with native FastAPI `Depends(...)` — parameters are naturally per-request isolated and cannot be overwritten via shared attributes;
3. A synchronous `def` endpoint has no such window (it blocks the event loop, though, so it is not ideal for high-concurrency IO).

> This only affects request-scoped data stored on the shared instance; `@Injectable` business singletons should never hold request state. It is tracked under [Known limitations](/en/guide/#known-limitations-and-open-issues).

## Isolation with @Prefix

`@Prefix` both adds a path prefix and **isolates configuration by layer**. `use_dep`, middleware and attribute injection apply only to the layer where declared: inner blocks are unaffected by the outer Controller/Prefix, and inner declarations do not affect outer or deeper blocks. Each layer is its own class instance.

A common need: some endpoints under a prefix require auth while others are public.

When the dependency is declared inside the block, only inner endpoints are protected:

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Prefix, Put, use_dep


def get_p(p: str = Query()) -> str:
    if len(p) < 5:
        raise HTTPException(400, 'p must be at least 5 chars')
    return p


@Controller('/foo')
class FooController:
    @Get('/bar1')
    def fn1(self):
        # outside the block: no p and no validation
        return ''

    @Prefix('/bar23')
    class Bar23:
        p: str = use_dep(get_p)

        @Post('/bar2')
        def fn2(self):
            return self.p

        @Put('/bar3')
        def fn3(self):
            return self.p
```

Declare the dependency on the outer layer and wrap the public endpoints in an empty `@Prefix()` instead:

```python
@Controller('/foo')
class FooController:
    p: str = use_dep(get_p)

    @Post('/bar2')
    def fn2(self):
        return self.p

    @Prefix()
    class Public:
        @Get('/bar1')
        def fn1(self):
            return ''
```

> Isolation follows the **declaration layer's class/block**, not the path string. Two blocks may produce the same URL but keep independent configuration; duplicate `url + method` still stacks route/middleware behavior — see [route order](/en/guide/routing#route-order-and-matching) and [middleware matching rules](/en/guide/middleware#matching-rules).

## Common patterns

### Auth and current user

```python
from fastapi import Header, HTTPException

def current_user(authorization: str | None = Header(default=None)):
    if not authorization:
        raise HTTPException(status_code=401, detail='Unauthorized')
    return verify_token(authorization)


@Controller('/orders')
class OrderController:
    user = use_dep(current_user)

    @Get('/mine')
    def mine(self):
        return {'uid': self.user.id}
```

### Pagination

```python
def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}
```

### Composing dependencies

Dependency functions can depend on each other; FastAPI builds the tree, and `use_dep` simply attaches it to a class attribute:

```python
def get_db(): ...
def get_repo(db=Depends(get_db)): ...
```

## Relationship with native Depends

`use_dep` is a thin wrapper over FastAPI's `Depends`, so validation, exception handling, caching, `yield` cleanup and concurrency limits are **identical** to native `Depends`. The only differences are declaration location (class attribute vs signature) and access (`self.xxx` vs a parameter).

For truly global dependencies, use FastAPI's native `dependencies=[Depends(...)]` on `Controller(...)` or the returned app rather than abusing `use_dep`.

## use_dep vs attribute injection (DI): how to choose

Both expose values via `self.xxx`, but timing and lifecycle differ completely:

| Dimension          | `use_dep`                                  | `@Injectable` / attribute injection         |
| ------------------ | ------------------------------------------ | ------------------------------------------- |
| Resolution timing  | Per **request** (FastAPI resolution)       | Once at import/decoration (container singleton) |
| Request context    | Yes (`Request`/`Header`/`Query`/`Path`)   | No                                          |
| Lifecycle         | By `scope`/cache, can `yield` cleanup       | Process-wide singleton until shutdown      |
| Best for          | Auth user, pagination, UA, request DB session | Services, Repositories, config, pools      |
| Failure timing     | Before endpoint, per request               | Startup error at import time        |
| FastAPI alignment  | Fully aligned (OpenAPI, overrides)          | Own container, independent from FastAPI deps |

Decision tree:

```text
Does the value depend on request info (Request/Header/Query/current user)?
├─ Yes → use_dep
└─ No  → Is it a stateless/reusable business component?
        ├─ Yes → @Injectable / @Bean (see Dependency Injection)
        └─ Just fixed config/constant → plain attribute or parameterless use_dep
```

They compose: inside a `use_dep` function you can `inject(Service)` a singleton or use ordinary `Depends`.

## Best practices

1. Extract `use_dep` only when **multiple endpoints of one layer reuse it**; single-endpoint deps belong in the signature.
2. Keep dependency functions focused on parsing/validation/resource acquisition; put business logic in `@Injectable` Services.
3. Put auth at the outer `Controller` and isolate public endpoints with an empty `@Prefix()` instead of relying on per-endpoint omission.
4. For request-scoped resources (DB connection, transaction), use `yield` dependencies with an explicit `scope` so connections are returned.
5. Avoid request-only objects for MCP-exposed tools — MCP cannot resolve them; see [known boundaries](/en/guide/mcp#known-boundaries-and-open-issues).

## Next steps

- [Middleware](/en/guide/middleware): the same layer isolation rules
- [Routing & Views](/en/guide/routing): `@Prefix` concatenation and edge cases
- [Dependency Injection](/en/guide/dependency-injection): singletons outside requests
- [All API](/en/api/#use_dep): `use_dep` parameter reference
