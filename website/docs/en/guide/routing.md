# Routing & Views

Routes are declared with decorators: route decorators such as `@Get` and `Controller().get()` take the same parameters as FastAPI's `app.get`, and `Controller(...)` takes the same parameters as `APIRouter(...)` (plus the request-body limit options). **In all three styles the function or class must finally be passed to `provide_app(controllers=[...])` to be mounted on the app**: bare `@Get` and class views are mounted directly by `provide_app`; the chained form first registers the route on the Controller instance at decoration time, and `provide_app` then includes it into the app.

## Available decorators

| Decorator                                                      | FastAPI capability                         |
| -------------------------------------------------------------- | ------------------------------------------ |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options`  | Corresponding HTTP method                 |
| `Req` / `Controller().api_route()`                             | Generic route, methods via `methods=[...]`|
| `WS` (alias of `WebSocket`) / `Controller().websocket()`       | WebSocket route                            |

Full parameters: [All API](/en/api/routing/common-parameters).

### Style 1: module-level function (FBV)

Decorate a **module-level** function. The path has no Controller prefix.

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

### Style 2: chained on a Controller instance

A single-function endpoint mounted through a Controller, so it can carry a prefix.

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

The final path is `/api/ping`. `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` mirror the standalone decorators; `.api_route(...)` and `.websocket(...)` work too.

### Style 3: class-based view (CBV, recommended)

Put the prefix on `@Controller`; method decorators own only their sub-path:

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, Post, provide_app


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


app = provide_app(controllers=[UserController])
```

- Only class-view methods have `self`, which is injected automatically; styles 1 and 2 are plain functions without `self`, so class-attribute features such as `use_dep` shared dependencies and `use_http_middleware` layer-scoped middleware are unavailable (native `Depends` in function parameters and app-level middleware still work). A class-view method may omit `self`, but then it has no instance state.
- Path `''` (e.g. `@Post()`) means "use the current layer prefix", giving `POST /user`.
- Method decorators are active only when their class is decorated by `@Controller` (or lives in a `@Prefix` block).

## Choosing a view style

| What | When to use |
| --- | --- |
| `@Get('/ping')` on a module-level function | A single endpoint with no Controller prefix |
| `@Controller('/api').get('/ping')` | A single endpoint mounted through a Controller, with prefix and other router parameters |
| `@Controller('/user')` on a class | Groups of endpoints, **the recommended default** |

Guidance:

- Use **one `@Controller` class per business module**; put the prefix on the class and let methods own their paths.
- The first two are both single endpoints; they differ only in mount target: `@Get` bypasses the Controller, while the chained form adds a Controller prefix and group-level parameters.
- Mix all three styles.

## Generic routes: Req and api_route

To let one path answer multiple methods, use `Req` (or `api_route`) with `methods`:

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

The default is `['GET']`.

## Route parameters

`response_model`, `status_code`, `tags`, `dependencies`, `summary`, `responses`, `deprecated`, `openapi_extra`, etc. are passed straight through to FastAPI, just like native routes (e.g. `@Get('/all', response_model=list[str], summary='List all users')`). For the full list, the body-limit parameters (`strict_content_type` / `max_body_size` / `form_limits`, new in FastAPI 0.169) and their inheritance/override rules, see [Common Parameters for Route Decorators](/en/api/routing/common-parameters).

## Prefix: grouping and isolation

`@Prefix` divides a Controller into blocks that can be nested arbitrarily; prefixes concatenate in declaration order:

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

`@Prefix` does two things:

1. **Adds a common prefix** shared by every route in the block, nestable at any depth;
2. **Isolates configuration by layer**: `use_dep`, middleware and attribute injection apply only to the layer where they are declared. Inner and outer blocks do not affect each other. Each layer is a separate class and cannot read outer attributes — redeclare what you need.

A no-arg `@Prefix()` only isolates configuration without adding a path segment. For the full example (including `use_dep` and attribute injection) and the path assembly matrix, see [Prefix](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases).

## WebSocket

`WS` is an alias for the `WebSocket` route decorator and accepts only `path`, `name`, `dependencies`:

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

It can also be a function view mounted directly on the app. See [WebSocket](/en/api/routing/websocket) for the full parameters and notes; WebSocket middleware is covered in [Middleware](/en/guide/middleware#websocket-middleware); WebSocket routes are **not** registered as MCP tools.

## Route order and matching

Within a layer, routes are registered and matched in declaration order, so put static paths before dynamic ones; different Controllers / `@Prefix` blocks are registered in the order of the `provide_app(controllers=[...])` list, so place more specific views earlier when paths may overlap; avoid duplicate `url + method` declarations across views. For the full rules and example, see [Common Parameters for Route Decorators](/en/api/routing/common-parameters#route-order-and-matching).

## Assembly

Everything must go through `provide_app` or nothing is mounted:

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

The returned object is a standard `FastAPI`; keep calling `add_middleware`, `mount`, `add_exception_handler`, `include_router`, etc.

## Common mistakes

| Symptom | Cause / fix |
| ------- | ----------- |
| Route 404 though code looks right | View missing from `provide_app(controllers=...)` |
| Bare `@Get` inside a class is inactive | The class must be decorated by `@Controller` (or live in its `@Prefix` block) and passed to `provide_app`; functions nested inside other functions are not mounted |
| Chained function fails with missing `self` (422) | `self` belongs only to class views; chained/bare functions must not declare `self` |
| Endpoint in a nested class not active | Nested class must use `@Prefix` inside a `@Controller` |
| Controller construction error: prefix must not end with `/` | Remove the trailing slash from `Controller(prefix=...)`; see [edge cases](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases) |
| Static path returns a dynamic value | Registration order; place static routes before `/{param}` |
| Injected attribute missing | Attribute has an assignment/default (only annotation is injected), or dependency is unregistered |

## Best practices

1. One `@Controller` per business module; use nested `@Prefix` blocks for layer-scoped dependencies and middleware.
2. Prefer class views; stack `@MCPTool()` outside the route decorator for endpoints exposed as MCP tools.
3. Declare static routes before dynamic ones; never duplicate `url + method`.
4. Put route-level limits such as `max_body_size` on the closest Controller and override per route only when needed.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): inject Services into Controllers
- [Shared Dependencies](/en/guide/common-dependency): extract repeated deps with `use_dep`
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split and assemble with `mount`
- [All API](/en/api/routing/common-parameters): full parameter reference
