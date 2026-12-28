# Routing & Views

Routes are declared with decorators whose parameters match those of FastAPI's `app.get` / `APIRouter.get`. Declaration only collects routes; mounting happens in `provide_app(controllers=[...])`, so every view must be passed to `controllers`.

## Three Declaration Styles

| Style                                      | Where the route is mounted            | Use case                      |
| ------------------------------------------ | ------------------------------------- | ----------------------------- |
| `@Get('/ping')` on a module-level function | The app itself, no prefix             | Standalone endpoint           |
| `@Controller('/api').get('/ping')`         | That `Controller` instance            | One endpoint needs a prefix   |
| `@Controller('/user')` on a class          | That `Controller` instance            | Grouping endpoints, recommended |

Available route decorators:

| Decorator                                                       | Description                                                |
| --------------------------------------------------------------- | ---------------------------------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options`    | Corresponding HTTP methods                                 |
| `Req` / `Controller().api_route()`                              | Generic route; specify methods with `methods=[...]`         |
| `WS` (alias of `WebSocket`) / `Controller().websocket()`        | WebSocket route                                            |

## Function-Based Views (FBV)

### Decorate a module-level function directly

Top-level functions are attached to the app without a prefix. Note that the function must be defined at module top level; functions defined inside a class or another function are treated as methods, and a standalone `@Get` will not register a route:

```python
from fastapi_boot.core import Get

@Get('/ping')
def ping():
    return 'pong'
```

### Attach to a Controller instance

To give a single endpoint a prefix, create a `Controller` instance and call its method decorator. The instance only carries the one endpoint it decorates:

```python
from fastapi_boot.core import Controller

@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

The final path is `/api/ping`. The instance methods `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` are equivalent to the same-named decorators; `.api_route(...)`, `.websocket(...)`, and `.websocket_route(...)` are also available with the same parameters as their decorator counterparts.

This style only suits top-level functions; the function is handled as a regular endpoint and does not receive instance state. Use class-based views when the endpoint needs access to instance state.

## Generic Routes: Req and api_route

To let one path respond to multiple methods, use `Req` (or `api_route`) with `methods`:

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

## Class-Based Views (CBV)

The recommended organization: put the prefix on `@Controller`; method decorators only care about their own paths.

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, Post


class UserDTO(BaseModel):
    name: str


@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto
```

- When the first parameter of a method is named `self`, the framework injects the current `Controller` instance automatically at call time; it does not need to be declared in the endpoint signature.
- A path of `''` (as in `@Post()`) means the current layer's prefix is used directly, i.e. `POST /user`.
- Method decorators are scanned only when the enclosing class is decorated by `@Controller` (or `@Prefix`); the class must be passed to `provide_app`.

## Route Parameters

Parameters such as `response_model`, `status_code`, `tags`, `dependencies`, and `include_in_schema` are passed through directly, exactly as in FastAPI:

```python
from fastapi_boot.core import Controller, Get


@Controller('/user', tags=['users'])
class UserController:
    @Get('/all', response_model=list[str], summary='List all users')
    async def get_all(self):
        return []
```

For the full list, see [All API](/en/api/#common-parameters-for-route-decorators).

## Prefix: Grouping and Isolation

`@Prefix` divides route blocks inside a Controller and can be nested at any depth. Each layer's prefix is concatenated in declaration order:

```python
from fastapi_boot.core import Controller, Get, Prefix


@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

The final path is `/admin/v1/ping`.

Concatenation rules:

| Declaration                                                        | Final path      |
| ------------------------------------------------------------------ | --------------- |
| `@Controller('/user')` + `@Get('/all')`                            | `/user/all`     |
| `@Controller('/user')` + `@Post()`                                 | `/user`         |
| `@Controller('/user')` + `@Prefix('/v1')` + `@Get('/ping')`        | `/user/v1/ping` |

Prefixes are concatenated as plain strings; **do not end them with `/`**, otherwise `//` appears.

The more important purpose of `@Prefix` is **configuration isolation**: `use_dep`, middleware, and class-attribute injection only apply to the layer where they are declared. Inner blocks are unaffected by outer layers and never affect them in return. See [Common Dependencies](/en/guide/common-dependency) and [Middleware](/en/guide/middleware). Each layer is an independent class instance; an inner layer cannot access the outer Controller's attributes — redeclare them there if needed.

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)

    @Get('/bar1')
    def fn1(self):
        return self.p          # dependency declared on this layer

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # independently declared in the inner layer

        @Get('/bar2')
        def fn2(self):
            return self.p
```

## WebSocket

`WS` is an alias of the `WebSocket` route decorator and only takes `path`, `name`, and `dependencies`:

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

It can also be attached to the app as a function-based view:

```python
from fastapi import WebSocket
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

WebSocket middleware usage is covered in [Middleware](/en/guide/middleware).

## Route Ordering

Within a layer, routes are registered in declaration order, and FastAPI matches in registration order. Static paths must come before dynamic ones, otherwise `/{name}` will consume `/all` first:

```python
@Controller('/user')
class UserController:
    @Get('/all')          # registered first: /user/all
    def get_all(self):
        return []

    @Get('/{name}')       # registered second: /user/{name}
    def get_by_name(self, name: str):
        return name
```

## Assembly

All views above must ultimately be passed to `provide_app`, otherwise they are not mounted:

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

## Next Steps

- [Dependency Injection](/en/guide/dependency-injection): inject services into Controllers
- [Common Dependencies](/en/guide/common-dependency): extract layer-wide dependencies with `use_dep`
- [Middleware](/en/guide/middleware): add HTTP / WebSocket middleware to routes
