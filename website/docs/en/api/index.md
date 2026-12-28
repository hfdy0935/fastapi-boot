# All API

This page lists every public API in `fastapi_boot.core` and `fastapi_boot.tortoise_utils`. Each entry includes the **signature, parameter table, usage and notes**; worked examples live in the guide pages.

## Exports

```python
from fastapi_boot.core import (
    # App
    provide_app,
    # Routing
    Controller, Prefix,
    Get, Post, Put, Delete, Head, Patch, Trace, Options,
    Req, WebSocket as WS,   # WS is an alias of the WebSocket route decorator
    # Dependency injection
    Injectable, Bean, inject, use_dep,
    # Middleware
    use_http_middleware, use_ws_middleware,
    # MCP
    MCPTool,
)

# Tortoise helpers
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete as SqlDelete
```

> Internal modules (`core/routing.py`, `core/model.py`, `core/const.py`, `core/DI.py`, etc.) are not part of the public API contract and may change across versions; do not depend on them directly.

## App

### provide_app

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

Creates and assembles the `FastAPI` instance. Views in `controllers` are mounted and MCP tools registered at this point.

| Parameter     | Description                                                                 |
| ------------- | --------------------------------------------------------------------------- |
| `app`         | An existing `FastAPI`; a new one is created when omitted. When provided, only mounting happens |
| `controllers` | Controller classes and top-level function views; anything not listed is not mounted |
| `mcp`         | Existing `FastMCP` (usually from `app.mcp()`); lazily created on the first `MCPTool` when omitted |

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# Create a new app
app = provide_app(controllers=[UserController])

# Or pass an instance with lifespan / exception handlers already configured
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

**Notes**: decorators only register configuration; routes, middleware and MCP tools are all mounted together in `provide_app`. When no `mcp` is passed explicitly, multiple `MCPTool` decorators in one app share one auto-created FastMCP instance and the same `/mcp` endpoint. The return value is a standard `FastAPI`, so you can keep using `add_middleware`, `mount`, `add_exception_handler`, `include_router`, etc.

**Note**: `controllers` is explicit registration, not auto-scanning; listed classes/functions must have been imported or they will not be mounted.

## Routing

### Common Parameters for Route Decorators

The parameters of `Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` match FastAPI route parameters; unknown ones are passed through.

| Parameter                                           | Description                                            |
| --------------------------------------------------- | ------------------------------------------------------ |
| `path`                                              | Route path, default `''`                               |
| `methods`                                           | Only for `Req`, default `['GET']`                      |
| `response_model`                                    | Response model                                         |
| `status_code`                                       | Response status code                                   |
| `tags`                                              | OpenAPI tags, default `[]`                             |
| `dependencies`                                      | Route-level native FastAPI dependencies                |
| `summary` / `description`                           | Summary / detailed description                         |
| `response_description`                              | Response description, default `Successful Response`    |
| `responses`                                         | Additional response declarations                        |
| `deprecated`                                        | Mark deprecated                                        |
| `operation_id`                                      | OpenAPI operationId                                   |
| `response_model_include` / `exclude`                | Response field filtering                               |
| `response_model_by_alias`                           | Serialize by alias, default `True`                     |
| `response_model_exclude_unset` / `_defaults` / `_none` | Serialization options                              |
| `include_in_schema`                                 | Visible in docs, default `True`                        |
| `response_class`                                    | Response class, default `JSONResponse`                  |
| `name`                                              | Route name (used by `url_path_for`)                    |
| `callbacks` / `openapi_extra`                       | OpenAPI extensions                                     |
| `generate_unique_id_function`                       | operationId generator                                  |
| `strict_content_type`                               | Reject JSON body without `Content-Type`; default `Default(True)`, inherits when unset |
| `max_body_size`                                     | Body size cap in bytes; `None` inherits/unlimited; `0` empty-only |
| `form_limits`                                       | Dict: `max_fields` / `max_files` / `max_part_size`     |

Instance methods on a `Controller` (`.get(...)`, `.api_route(...)`) additionally accept `route_class_override` for a custom `APIRoute`.

```python
@Get('/users', response_model=list[UserVO], tags=['users'], summary='List users')
async def list_users():
    ...
```

**Notes**: these decorators are thin wrappers for the corresponding HTTP method and accept the same parameters as FastAPI routes. When a route does not explicitly set limits such as `strict_content_type`, it inherits the Controller / app configuration.

**Caveats**:

- Path parameters use Starlette syntax such as `/{item_id}`. Dynamic segments have a known middleware-matching limitation — see [matching rules](/en/guide/middleware#matching-rules).
- Exceeding `form_limits` returns **400**; missing required form fields returns **422**.

### Req

Generic route decorator; specify one or more methods with `methods`:

```python
from fastapi_boot.core import Controller, Req

@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id}
```

**Notes**: passing multiple `methods` registers one same-path route per method.

### WebSocket (alias WS)

Parameters: `path`, `name`, `dependencies`.

```python
from fastapi import WebSocket
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

**Notes**: WebSocket middleware wraps the send direction when the connection is handled — see [Middleware](/en/guide/middleware#websocket-middleware).

**Note**: WS routes are not registered as MCP tools; stacking `MCPTool` on a WS endpoint emits an `invalid MCP decorator usage` warning by design.

## Controller

### Controller

```python
Controller(
    prefix: str = '',
    *,
    tags=None, dependencies=None, default_response_class=Default(JSONResponse),
    responses=None, callbacks=None, routes=None, redirect_slashes=True,
    default=None, dependency_overrides_provider=None, route_class=APIRoute,
    on_startup=None, on_shutdown=None, lifespan=None, deprecated=None,
    include_in_schema=True, generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True, max_body_size=None, form_limits=None,
)
```

`Controller` extends `fastapi.APIRouter`. Beyond the commonly used parameters below, all other `APIRouter` parameters are accepted and passed through unchanged.

| Parameter                 | Description                                                 |
| ------------------------- | ----------------------------------------------------------- |
| `prefix`                  | Path prefix; **prefer one segment and no trailing slash**; multi-segment prefixes have a known issue — see [routing edges](/en/guide/routing#path-assembly-rules-and-verified-edge-cases) |
| `tags`                    | OpenAPI tags for the group                                 |
| `dependencies`            | Native FastAPI dependencies for the group                  |
| `default_response_class`  | Default response class                                     |
| `responses`               | Additional responses                                       |
| `deprecated`              | Mark deprecated                                            |
| `include_in_schema`       | Visible in docs, default `True`                           |
| `redirect_slashes`        | Auto slash redirect, default `True`                       |
| `strict_content_type`     | Strict Content-Type validation for the group, default `True` (`Default` inherits) |
| `max_body_size`           | Group body cap in bytes; `None` inherits/unlimited          |
| `form_limits`             | Group form parsing limits dict                              |

Two usages:

```python
from fastapi_boot.core import Controller, Get

# Decorate a class (multiple endpoints)
@Controller('/user', tags=['users'])
class UserController:
    service: UserService    # attribute injection

    @Get('/all')
    async def get_all(self):
        ...

# Decorate a single function (chained FBV)
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

**Notes**: decorating a class recursively scans its methods and `@Prefix` blocks, creates an instance and mounts the routes; `provide_app` then adds them to the app. Chained `.get(...)` mounts directly on the instance and joins prefixes correctly. A `prefix` ending in `/` is rejected by FastAPI.

### Prefix

```python
Prefix(prefix: str = '')
```

Divides a Controller into isolation blocks, arbitrarily nestable; paths concatenate and `use_dep`, middleware and attribute injection are layer-scoped.

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

**Notes**: `@Prefix('/v1')` adds the prefix to all paths inside the block; a no-arg `@Prefix()` only isolates configuration without adding a path. Dependencies and middleware are independent per layer.

## Dependency Injection

### Injectable

```python
Injectable(cls)            # register by type
Injectable(name)(cls)      # register by type + name
```

Registers a class instance as a bean, created once at decoration.

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

**Notes**: at decoration time the instance is created immediately, with constructor parameters and annotation-only class attributes resolved and injected, then stored in the global container by type (or type + name). Re-registration warns and replaces the old instance.

### Bean

```python
Bean(func)                 # register return value by annotation type
Bean(name)(func)           # register by type + name
```

Registers a factory function's return value. The return annotation is mandatory or decoration raises `AssertionError`.

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

**Notes**: like `Injectable`, factory parameters are injected and the return value is registered by its annotation. Suits third-party classes, complex construction and multiple implementations.

### inject

```python
inject(tp: type[T], name: str | None = None) -> T
```

Looks up a dependency; raises `InjectFailException` if missing.

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

**Note**: the container is process-wide and shared across sub-apps; `name` matches beans registered via `Annotated[T, name]`.

### use_dep

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

Declares a per-request dependency as a class attribute; the result is written to `self.<name>` at request time.

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

| Parameter          | Description                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `dependency`       | Dependency function; internally `Depends(dependency)`                                   |
| `use_cache`        | Reuse within one request, default `True`, aligned with FastAPI                           |
| `scope`            | yield lifecycle `function` / `request` / `lifespan`; `None` = FastAPI default; `lifespan` requires `use_cache=True` |
| `max_concurrency`  | Max concurrent calls; shared by the same `use_dep` object across the layer's routes      |

**Notes**: equivalent to using native `Depends` on every endpoint of this layer; validation, exceptions, caching, `yield` cleanup and concurrency behavior are identical — the only difference is that the result is read via `self.<name>`.

**MCP difference**: parameterless deps are additionally dual-registered with FastMCP `Depends` and run on MCP; parameterized deps are not and degrade to plain tool inputs. See [MCP dependency behavior](/en/guide/mcp#how-use_dep-dependencies-behave-on-mcp).

**Concurrency note**: the Controller instance is shared globally and results are written to the same instance attribute; if an async endpoint reads `self.<name>` only after its first `await`, concurrent requests may cross values. Capture it into a local before the first `await`, or use a native `Depends` parameter. See [concurrency on the shared instance](/en/guide/common-dependency#concurrency-on-the-shared-instance).

## Middleware

### use_http_middleware

```python
use_http_middleware(*dispatches: Callable[[Request, Callable], Any])
```

Declares layer-scoped HTTP middleware with signature `(request, call_next)`; must be async. Multiple middleware form an onion model; **later arguments are outer**.

```python
@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(http_middleware_1, http_middleware_2)

    @Get()
    def ping(self):
        return 'ok'
```

**Notes**: applies only to endpoints declared on this layer; after exact matching by final path and method it wraps them in the onion model. For global middleware use `app.add_middleware` directly.

**Limitations**: dynamic paths (`{param}`) do not match; duplicate `url + method` stacks middleware. See [matching rules](/en/guide/middleware#matching-rules).

### use_ws_middleware

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable], Any],
    only_message: bool = False,
)
```

Declares layer-scoped WebSocket middleware with signature `(websocket, call_next)`.

| Parameter      | Description                                                                       |
| -------------- | --------------------------------------------------------------------------------- |
| `dispatches`   | Middleware functions; later arguments are outer                                   |
| `only_message` | `False`: connect/send/close events; `True`: only message sending                 |

```python
@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        ...
```

**Notes**: wraps only the WebSocket send direction; with `only_message=True`, connect/disconnect events pass through directly.

## MCP

Requires `fastapi-boot[mcp]`; see [MCP Tools](/en/guide/mcp) for the full guide.

### MCPTool

```python
MCPTool(
    name: str | None = None,
    *,
    version: str | int | None = None,
    title: str | None = None,
    description: str | None = None,
    icons: list[mcp_types.Icon] | None = None,
    tags: set[str] | None = None,
    output_schema: dict[str, Any] | EllipsisType | None = ...,
    annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    app: AppConfig | dict[str, Any] | bool | None = None,
    task: bool | TaskConfig | None = None,
    timeout: float | None = None,
    auth: AuthCheck | list[AuthCheck] | None = None,
    run_in_thread: bool = True,
)
```

A decorator factory stacked **above** the HTTP route decorator of a normal Controller endpoint, registering that endpoint as an MCP tool. It also supports chained decoration of a single top-level function (`@MCPTool() @Controller('/x').get('/y')`) or a bare `@Get` top-level function (must be listed in `provide_app(controllers=[...])`). The tool name defaults to the function name (overridable via the positional argument or `name`); schemas are generated from signatures and the docstring or `description` describes the tool. All other parameters map one-to-one to FastMCP `tool()` keyword arguments.

```python
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# Chained single endpoint (top-level function must be in controllers)
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


app = provide_app(controllers=[BookController, get_book])
```

**Notes**: HTTP routes and MCP tools share the same function declaration; endpoints without `MCPTool` are not registered. When no `mcp` instance is passed, one is created automatically and shared on the same `/mcp` endpoint. `MCPTool` requires parentheses and must sit outside the route decorator.

**Limitations**:

- WebSocket routes are not tools; stacking `MCPTool` on one emits an `invalid MCP decorator usage` warning (intentional).
- Top-level functions (chained or bare `@Get`) must be listed explicitly in `provide_app(controllers=[...])`.
- MCP calls bypass FastAPI dependency resolution; parameterized `use_dep` is not dual-registered. See [known boundaries](/en/guide/mcp#known-boundaries-and-open-issues).

## Tortoise Helpers

Install the optional extra and initialize Tortoise first; see [Tortoise Helpers](/en/guide/tortoise).

### Sql

```python
Sql(sql: str, connection_name: str = 'default')
```

Runs raw SQL and returns `tuple[int, list[dict]]` (row count, result rows).

| Method           | Description                                                                 |
| ---------------- | --------------------------------------------------------------------------- |
| `fill(**kwds)`   | Direct string replacement for identifiers only; returns self for chaining   |
| `execute(**kwds)`| Direct execution; values parameter-bound                                    |
| `__call__(func)` | Decorates a function/method; placeholders resolve from arguments (`{dto.id}`) |

**Notes**: `{...}` placeholders are converted to the database dialect automatically and values are parameter-bound at execution, so injection is prevented. `.fill` is unescaped direct replacement and **must never be used for user input** — only for structural identifiers such as table/column names.

### Select

```python
Select(sql, connection_name='default')
Select.execute(expect: type | None, /, **kwds)   # expect is positional-only
```

Return shape from annotation or `expect`:

| Annotation / `expect`           | Return value                                      |
| ------------------------------- | ------------------------------------------------- |
| Omitted, `list`, `list[dict]`   | `list[dict]`                                      |
| `T` (`BaseModel` / `Model`)     | `T` or `None`; multiple rows take first + warning |
| `list[T]`                       | `list[T]`                                         |

```python
await Select('select * from {table} where id={id}').fill(table='user').execute(
    UserVO, id=1
)
```

### Insert / Update / Delete

Same usage as `Sql`; always return `int` affected rows regardless of annotation.

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

**Notes**: all three always return the affected row count; `Select` additionally maps result rows to the model specified by the annotation or `expect`.

## Next steps

- Back to [Getting Started](/en/guide/) for the end-to-end flow
- [Dependency Injection](/en/guide/dependency-injection) and [Shared Dependencies](/en/guide/common-dependency) for usage scenarios
- [MCP Tools](/en/guide/mcp): expose selected Controller endpoints as MCP tools
- [Tortoise Helpers](/en/guide/tortoise): parameterized raw SQL and security practices
