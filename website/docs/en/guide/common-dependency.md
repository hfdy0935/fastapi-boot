# Shared Dependencies

Several endpoints in one Controller often share a dependency (auth, pagination, UA, tenant). `use_dep` lifts it to a class attribute: **declare once, use it on every endpoint of that layer**; the value is resolved **per request** and written to `self.<name>`.

Semantically it is equivalent to adding a FastAPI `Depends` to every endpoint of the layer, while keeping endpoint signatures clean.

## Basic usage

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

Key points:

- The attribute name is what you read as `self.ua`; declare multiple, and add a type annotation for docs/type checking.
- Exceptions raised by the dependency (e.g. `HTTPException`) fail the request before the endpoint runs, exactly like native `Depends`.
- Works for both HTTP and WebSocket routes.

See the [use_dep API](/en/api/di/use-dep) for the full signature and parameters (`use_cache`, `scope`, `max_concurrency`, etc.).

## Isolation with @Prefix

`@Prefix` both adds a path prefix and **isolates configuration by layer**. A `use_dep` declaration applies only to the layer where it is declared: inner blocks are unaffected by the outer Controller/Prefix, and inner declarations do not affect outer or deeper blocks. Each layer is its own class instance.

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

> Isolation follows the **declaration layer's class/block**, not the path string. Two blocks may produce the same URL but keep independent configuration; duplicate `url + method` still stacks routes.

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

Wrap the offset/limit calculation in a dependency, attach it with `use_dep`, and read it as `self.page_info`:

```python
from fastapi import Query
from fastapi_boot.core import Controller, Get, use_dep


def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}


@Controller('/books')
class BookController:
    page_info = use_dep(pagination)

    @Get('/')
    async def list_books(self):
        return self.page_info
```

`GET /books/` returns `{'offset': 0, 'limit': 20}`; `GET /books/?page=2&size=10` returns `{'offset': 10, 'limit': 10}`. Values outside `1..100` for `page`/`size` are rejected by FastAPI with 422.

### Composing dependencies

Dependency functions can depend on each other; FastAPI builds the tree, and `use_dep` simply attaches it to a class attribute:

```python
def get_db(): ...
def get_repo(db=Depends(get_db)): ...
```

## Relationship with native Depends

`use_dep` is just syntactic sugar over FastAPI's `Depends`; it reuses FastAPI's dependency resolution underneath, so behavior is identical — only the declaration site (class attribute) and read style (`self.xxx`) differ. See the [use_dep API](/en/api/di/use-dep) for details.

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

## Best practices

1. **Extract `use_dep` only when multiple endpoints of one layer reuse it**; single-endpoint deps belong in the signature, just like native `Depends`.
2. **Keep dependency functions focused on parsing, validation and resource acquisition**; put business logic in `@Injectable` Services.
3. **Manage request-scoped resources with `yield` dependencies** (connections, transactions) and choose an appropriate `scope` so resources are released.
4. **Declare cross-cutting logic such as auth on the outer Controller** and wrap public endpoints in an empty `@Prefix()` instead of relying on per-endpoint omission.
5. **Do not mutate variables on the `@Controller` class**: its instance is shared across requests, so `self.xxx = ...` can be overwritten by concurrent requests. Endpoints should only call injected dependencies.

## Next steps

- [Middleware](/en/guide/middleware): the same layer isolation rules
- [Routing & Views](/en/guide/routing): `@Prefix` concatenation and edge cases
- [Dependency Injection](/en/guide/dependency-injection): singletons outside requests
- [All API](/en/api/di/use-dep): `use_dep` parameter reference
