# All API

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
)

# Tortoise helpers
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete as SqlDelete
```

## App

### provide_app

`provide_app(app=None, controllers=[])`: creates and assembles a `FastAPI` instance; views in `controllers` are mounted at this point.

| Parameter     | Description                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| `app`         | An existing `FastAPI` instance; a new one is created when omitted. Only route mounting is performed when passed |
| `controllers` | List of controller classes and top-level view functions; views not passed are not mounted    |

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# Create a new app directly
app = provide_app(controllers=[UserController])

# Or pass an instance with lifespan / exception handlers already configured
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

Returns a standard `FastAPI`; you can keep calling `add_middleware`, `mount`, `add_exception_handler`, `include_router`, etc.

## Routing

### Common Parameters for Route Decorators

Parameters of `Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` match FastAPI's route parameters:

| Parameter                                                      | Description                                            |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| `path`                                                         | Route path, default `''`                               |
| `methods`                                                      | Supported only by `Req`, default `['GET']`             |
| `response_model`                                               | Response model                                         |
| `status_code`                                                  | Response status code                                   |
| `tags`                                                         | OpenAPI tags                                           |
| `dependencies`                                                 | Route-level dependencies                               |
| `summary` / `description`                                      | Endpoint summary / detailed description                |
| `response_description`                                        | Response description, default `Successful Response`   |
| `responses`                                                    | Additional responses                                   |
| `deprecated`                                                   | Mark as deprecated                                     |
| `operation_id`                                                 | OpenAPI operationId                                    |
| `response_model_include` / `response_model_exclude`             | Response field filtering                               |
| `response_model_by_alias`                                      | Serialize by alias, default `True`                     |
| `response_model_exclude_unset` / `_defaults` / `_none`         | Response model serialization options                  |
| `include_in_schema`                                            | Show in API docs, default `True`                       |
| `response_class`                                               | Response class, default `JSONResponse`                 |
| `name`                                                         | Route name                                             |
| `callbacks` / `openapi_extra`                                  | OpenAPI extensions                                     |
| `generate_unique_id_function`                                  | operationId generator                                  |

Methods `.get(...)` / `.api_route(...)` on a `Controller` instance additionally support `route_class_override` (custom `APIRoute`).

```python
@Get('/users', response_model=list[UserVO], tags=['users'], summary='List all users')
async def list_users():
    ...
```

### Req

Generic request decorator; specify one or more methods with `methods`:

```python
from fastapi_boot.core import Controller, Req

@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id}
```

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

## Controller

### Controller

`Controller(prefix='', *, ...)` shares the same parameters as `APIRouter`. Commonly used:

| Parameter                | Description                                         |
| ------------------------ | --------------------------------------------------- |
| `prefix`                 | Path prefix; do not end with `/`                    |
| `tags`                   | OpenAPI tags for this group of routes               |
| `dependencies`           | Dependencies for this group of routes               |
| `default_response_class` | Default response class                              |
| `responses`              | Additional responses                                |
| `deprecated`             | Deprecated or not                                   |
| `include_in_schema`      | Show in API docs, default `True`                    |
| `redirect_slashes`       | Auto-redirect slashes, default `True`               |

All other parameters match `APIRouter`.

Two usages:

```python
from fastapi_boot.core import Controller, Get

# Decorate a class (multiple endpoints)
@Controller('/user', tags=['users'])
class UserController:
    service: UserService    # class-attribute injection

    @Get('/all')
    async def get_all(self):
        ...

# Decorate a single function
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

### Prefix

`Prefix(prefix='')`: divides isolation blocks inside a Controller and can be nested arbitrarily; paths are concatenated directly, and `use_dep`, middleware, and class-attribute injection are all isolated per layer.

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

## Dependency Injection

### Injectable

`Injectable(cls)` or `Injectable(name)(cls)`: registers a class instance as a Bean, creating the singleton at decoration time.

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### Bean

`Bean(func)` or `Bean(name)(func)`: registers a factory function's return value as a Bean. The return value must have a type annotation:

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### inject

`inject(tp, name=None)`: fetches a dependency from the container; raises `InjectFailException` if unregistered.

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

### use_dep

`use_dep(dependency, use_cache=True)`: declares a request-scoped dependency as a class attribute; the result is written to `self.<attribute name>` at request time.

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

| Parameter    | Description                                                                       |
| ------------ | --------------------------------------------------------------------------------- |
| `dependency` | Dependency function; internally `Depends(dependency)`                            |
| `use_cache`  | Reuse the result within one request, matching the same-named `Depends` parameter; default `True` |

## Middleware

### use_http_middleware

`use_http_middleware(*dispatches)`: HTTP middleware for this layer, with signature `(request, call_next)`; must be async. Multiple middleware follow the onion model, with later arguments on the outer layers.

```python
@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(http_middleware_1, http_middleware_2)

    @Get()
    def ping(self):
        return 'ok'
```

### use_ws_middleware

`use_ws_middleware(*dispatches, only_message=False)`: WebSocket middleware for this layer, with signature `(websocket, call_next)`.

| Parameter      | Description                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `dispatches`   | Middleware functions; later arguments are on the outer layers as well                           |
| `only_message` | `False`: connect, send, disconnect and all events enter; `True`: only message sending enters   |

```python
@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        ...
```

## Tortoise Helpers

Install the optional dependencies and initialize Tortoise first; see [Tortoise Helpers](/en/guide/tortoise).

### Sql

`Sql(sql, connection_name='default')`: executes raw SQL and returns `(rows, list[dict])`.

| Method              | Description                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `fill(**kwds)`      | Direct string replacement of placeholders; only for structural values like table/column names; returns self for chaining |
| `execute(**kwds)`   | Executes directly; business values are bound via parameterized queries                                             |
| `__call__(func)`    | Decorates a function or method; placeholders are taken from arguments                                              |

### Select

The return shape is determined by the annotation or by the first positional argument of `execute`:

| Annotation / `expect`          | Return value                                    |
| ------------------------------ | ----------------------------------------------- |
| Omitted, `list`, `list[dict]`  | `list[dict]`                                    |
| `T` (`BaseModel` / `Model`)    | `T` or `None`; first row when multiple, with a warning |
| `list[T]`                      | `list[T]`                                       |

```python
await Select('select * from {table} where id={id}').fill(table='user').execute(
    UserVO, id=1
)
```

`expect` can only be passed positionally; like `Sql`, `Select` supports the `connection_name` parameter (default `default`).

### Insert / Update / Delete

Usage is the same as `Sql`; the return value is always `int` (affected row count).

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

## Next Steps

- Return to [Getting Started](/en/guide/) and walk through the full flow
- See [Dependency Injection](/en/guide/dependency-injection) and [Common Dependencies](/en/guide/common-dependency) for use cases
