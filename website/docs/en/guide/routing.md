# Routing & Views

Routes are declared with decorators whose parameters match `app.get` / `APIRouter.get` in FastAPI. **Declarations only collect; mounting happens in `provide_app(controllers=[...])`**, so every view must be passed to `controllers`.

## Available decorators

| Decorator                                                      | FastAPI capability                         |
| -------------------------------------------------------------- | ------------------------------------------ |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options`  | Corresponding HTTP method                 |
| `Req` / `Controller().api_route()`                             | Generic route, methods via `methods=[...]`|
| `WS` (alias of `WebSocket`) / `Controller().websocket()`       | WebSocket route                            |

Full parameters: [All API](/en/api/#common-parameters-for-route-decorators).

## Three declaration styles

| Style                                   | Where it mounts               | Instance state | Best for                          |
| --------------------------------------- | ----------------------------- | -------------- | --------------------------------- |
| `@Get('/ping')` on a module-level function | The app itself, no prefix     | No             | Standalone, scattered endpoints   |
| `@Controller('/api').get('/ping')`      | That Controller instance       | No             | One endpoint needing prefix/MCP   |
| `@Controller('/user')` on a class       | That Controller instance      | Yes            | Groups of endpoints, recommended  |

### Style 1: module-level function (FBV)

Decorating a **module-level** function mounts it directly on the app with no prefix.

```python
from fastapi_boot.core import Get

@Get('/ping')
def ping():
    return 'pong'
```

> Functions nested inside a class or another function are not treated as top-level routes; move them to module scope or use a class/chained view instead.

### Style 2: chained on a Controller instance

To give a single endpoint a prefix, create a `Controller` and call its method decorator:

```python
from fastapi_boot.core import Controller

@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

The final path is `/api/ping`. `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` mirror the standalone decorators; `.api_route(...)` and `.websocket(...)` work too.

> The chained form supports multi-segment prefixes (`Controller('/a/b')` + `/x` → `/a/b/x`), but only top-level functions, with no instance state and no `@Prefix` isolation.

### Style 3: class-based view (CBV, recommended)

Put the prefix on `@Controller`; method decorators own only their sub-path:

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

- Name the first parameter `self` and the instance is injected automatically; omitting `self` still works but gives no instance state.
- Path `''` (e.g. `@Post()`) means "use the current layer prefix", giving `POST /user`.
- Method decorators are active only when their class is decorated by `@Controller` (or lives in a `@Prefix` block); the class must be passed to `provide_app`.
- The Controller instance is shared globally; request-scoped data has a [concurrency caveat](/en/guide/common-dependency#concurrency-on-the-shared-instance).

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

`response_model`, `status_code`, `tags`, `dependencies`, `summary`, `responses`, `deprecated`, `openapi_extra`, etc. are passed straight through to FastAPI:

```python
from fastapi_boot.core import Controller, Get

@Controller('/user', tags=['users'])
class UserController:
    @Get('/all', response_model=list[str], summary='List all users')
    async def get_all(self):
        return []
```

### Body-limit parameters (new in FastAPI 0.169)

Can be set on a method decorator (per route) or on `Controller(...)` (whole group):

| Parameter             | Behavior                                                                 |
| --------------------- | ------------------------------------------------------------------------ |
| `strict_content_type` | Strictly reject JSON parsing without `Content-Type`; default `True`       |
| `max_body_size`       | Total body size cap in bytes; `0` allows only an empty body, excess → **413** |
| `form_limits`         | Dict for form parsing: `max_fields`, `max_files`, `max_part_size`; excess → **400** |

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

An unset route-level value inherits the Controller/app configuration; an explicit route value overrides it. Full list: [All API](/en/api/#common-parameters-for-route-decorators).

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

1. **Adds a path prefix**, nestable at any depth;
2. **Isolates configuration by layer**: `use_dep`, middleware and attribute injection apply only to the layer where they are declared. Inner and outer blocks do not affect each other. Each layer is a separate class and cannot read outer attributes — redeclare what you need.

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
        p = use_dep(get_p)     # independently declared inside the inner layer

        @Get('/bar2')
        def fn2(self):
            return self.p
```

### Path assembly rules and verified edge cases

The matrix below was verified against **FastAPI 0.169.1** with the current implementation using `TestClient` (real requests).

| Controller prefix      | Prefix | endpoint | Verified final path              | Result |
| ---------------------- | ------ | -------- | -------------------------------- | ------ |
| `/foo`                 | none   | `/all`   | `/foo/all`                       | OK     |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`                | OK     |
| `/foo`                 | `''` (isolation only) | `/ping` | `/foo/ping`             | OK     |
| `/user`                | none   | `''`     | `/user` (`/user/` also reachable) | OK     |
| **`/api/v1` (multi)**  | none   | `/ping`  | **`/api/v1/v1/ping`**            | duplicated |
| **`/a/b` (multi)**    | `/c`   | `/ping`  | **`/a/b/b/c/ping`**              | duplicated |
| **`''` (empty)**      | `/v1`  | `/ping`  | **`/ping`** (`/v1` lost)         | broken |
| ends with `/`          | —      | —        | error when constructing Controller | rejected |

**Recommended usage**:

- Keep the `Controller` prefix to **one path segment** (`/user`, `/book`, `/app1`);
- Express deeper levels with nested `@Prefix('/v1')`, `@Prefix('/admin')`;
- Use a no-arg `@Prefix()` when you only need configuration isolation.

**Alternative** for genuinely multi-segment prefixes (e.g. `/api/v1`): the chained form `@Controller('/api/v1').get('/ping')` assembles the path correctly. The trade-off is no class instance and no `@Prefix` layer isolation.

### Slashes and redirects

`@Get('')` registers `/user`; with `redirect_slashes=True` (default), `/user/` gets a 307 redirect to `/user`. Set `redirect_slashes=False` on the Controller if you need strict canonical paths.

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

It can also be a function view mounted directly on the app. WebSocket middleware is covered in [Middleware](/en/guide/middleware#websocket-middleware); WebSocket routes are **not** registered as MCP tools.

## Route order and matching

- Within a layer, routes are registered in **declaration order**, and FastAPI matches in registration order. Put static paths before dynamic ones so `/{name}` does not swallow `/all`:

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

- Different Controllers / `@Prefix` blocks are all included into the same app; order depends on the `controllers=[...]` list. When overlap is possible, place the more specific view earlier.
- Avoid duplicate `url + method` declarations; the first registered route wins and layer middleware stacks on both.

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
| Top-level `@Get` nested in a function/class | Not a top-level route; move it to module scope or use a class view |
| Endpoint in a nested class not active | Nested class must use `@Prefix` inside a `@Controller` |
| Duplicated path segments | Multi-segment Controller prefix or trailing `/`; see [edge cases](#path-assembly-rules-and-verified-edge-cases) |
| Static path returns a dynamic value | Registration order; place static routes before `/{param}` |
| Injected attribute missing | Attribute has an assignment/default (only annotation is injected), or dependency is unregistered |

## Best practices

1. One `@Controller` per business module with a single-segment prefix; use `@Prefix` for deeper paths.
2. Prefer class views; stack `@MCPTool()` outside the route decorator for endpoints exposed as MCP tools.
3. Declare static routes before dynamic ones; never duplicate `url + method`.
4. Put route-level limits such as `max_body_size` on the closest Controller and override per route only when needed.
5. Use `response_model` instead of bare dicts for typed docs and output filtering.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): inject Services into Controllers
- [Shared Dependencies](/en/guide/common-dependency): extract repeated deps with `use_dep`
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split and assemble with `mount`
- [All API](/en/api/#common-parameters-for-route-decorators): full parameter reference
