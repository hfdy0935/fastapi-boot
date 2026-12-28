# Sub-applications

Larger services are often split into business sub-apps while the root app only mounts them. This uses FastAPI's native `mount`; the root can be a plain `FastAPI` or an instance returned by `provide_app`.

## Layout

```text
.
├── main.py
└── modules
    ├── user1
    │   ├── app.py
    │   └── controller.py
    └── user2
        ├── app.py
        └── controller.py
```

## Root app

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
```

The root can also be assembled with `provide_app` (root Controllers and sub-apps coexist):

```python
from fastapi_boot.core import provide_app
from modules.user1.app import app as app1

app = provide_app(controllers=[RootController])
app.mount('/user1', app1)
```

## Sub-apps

Each sub-app assembles its own Controllers with `provide_app`:

```python
# modules/user1/app.py
from fastapi_boot.core import provide_app
from modules.user1.controller import UserController

app = provide_app(controllers=[UserController])
```

```python
# modules/user1/controller.py
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'user1'
```

The route carries the mount prefix, e.g. `GET /user1/user`.

## Paths and middleware matching

- `@Controller('/user')` + `@Get()` inside a sub-app is externally `/user1/user`.
- Middleware declared on a sub-app matches **internal paths**: the mount prefix (`/user1`) is stripped before matching, so it does not affect the result. Static routes such as `/user1/user/all` were verified to hit correctly.
- Known limitation: parameterized routes (`/user/{name}`) do not hit layer middleware due to template/actual-path mismatch; see [matching rules](/en/guide/middleware#matching-rules).

## MCP endpoints

Every sub-app that has called `app.mcp()` owns its FastMCP instance and `/mcp` endpoint. After mounting:

| Sub-app                         | MCP endpoint (external) |
| ------------------------------- | ----------------------- |
| `app.mount('/user1', app1)`     | `/user1/mcp`            |
| `app.mount('/user2', app2)`     | `/user2/mcp`            |

Business sub-apps therefore expose isolated MCP services, while multiple `@MCPTool()` decorators in one sub-app share that sub-app's single FastMCP instance. To aggregate tools at the root, keep them in one app or create `mcp` at the root and inject via `provide_app(mcp=mcp)` (mounted sub-app endpoints remain separate from the root endpoint).

## Shared dependencies: process-wide container

The DI container is a **process-wide singleton** independent of app instances. Beans registered in a sub-app are visible to the whole process, so a `@Injectable` service from `user1` can be injected directly into a `user2` Controller:

```python
# modules/user1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'user1'
```

```python
# modules/user2/controller.py
from fastapi_boot.core import Controller, Get
from modules.user1.service import UserService


@Controller('/user')
class User2Controller:
    service: UserService

    @Get()
    def fn(self):
        return 'user2'
```

Access via `self.service.greet()`. The prerequisite is that the `user1` module is imported — **import order is dependency order**; a missing dependency raises `InjectFailException` at decoration time. Importing all sub-app modules centrally at entry (or importing their `app`) guarantees this.

> Global sharing also means that two sub-apps registering an **unamed bean of the same type** replace each other with a warning. Use names to distinguish implementations across sub-apps or keep same-type beans within one business domain.

## Lifecycle and database

- Each sub-app is its own `FastAPI` with its own `lifespan`; Starlette manages mounted app lifespans.
- Tortoise connections are process-wide. Initialize `Tortoise.init` once at the root (or a unified startup hook); sub-apps select connections with `connection_name`. See [Tortoise Helpers](/en/guide/tortoise).
- For request-scoped resources shared across sub-apps, use `use_dep` `yield` dependencies with an explicit `scope`; never store them in global singletons.

## Best practices

1. Split by business domain; the root only mounts and hosts global middleware/exception handling.
2. Import all sub-app modules explicitly at entry to guarantee bean registration order; do not rely on implicit side effects.
3. Put cross-sub-app Services in a shared package and register once with `@Injectable`; distinguish same-type implementations by name.
4. Let each sub-app own `/<prefix>/mcp` for isolated MCP; aggregate at the root if a unified entry is needed.
5. Keep the clear hierarchy "mount prefix + single-segment Controller prefix" to avoid multi-segment prefix issues (see [routing edge cases](/en/guide/routing#path-assembly-rules-and-verified-edge-cases)).

## Next steps

- [Tortoise Helpers](/en/guide/tortoise): database tools in sub-apps
- [MCP Tools](/en/guide/mcp): sub-app MCP endpoints and custom instances
- [All API](/en/api/#provide_app): `provide_app` parameters
