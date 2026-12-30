# provide_app

Creates and assembles the `FastAPI` instance — the single mounting entry point for views and MCP tools.

## Signature

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

## Parameters

| Parameter     | Type                          | Default | Description                                                                                  |
| ------------- | ----------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None`             | `None`  | An existing `FastAPI`; a new one is created when omitted. When provided, only mounting happens |
| `controllers` | `list[Any]`                   | `[]`    | Controller classes and top-level function views; anything not listed is not mounted          |
| `mcp`         | `FastMCP \| None`             | `None`  | Existing `FastMCP` (usually from `app.mcp()`); lazily created on the first `MCPTool` when omitted |

## Return value

A standard `fastapi.FastAPI` instance.

## Example

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# Create a new app
app = provide_app(controllers=[UserController])

# Or pass an instance with lifespan / exception handlers already configured
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

Passing an existing `app` only appends fastapi-boot views; it never replaces the instance. Native `@app.get`, `APIRouter`, `add_middleware`, exception handlers and lifespan keep working. See [Getting Started](/en/guide/) for a complete mixed example.

### MCP tools

```python
from fastapi import FastAPI
from fastapi_boot.core import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool()  # Order: MCPTool is the outer decorator
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# Without mcp: created lazily on the first MCPTool, default endpoint /mcp
app = provide_app(controllers=[BookController])

# Or pass an explicit FastMCP instance with a custom path
app = FastAPI()
mcp = app.mcp('/assistant')
provide_app(app=app, controllers=[BookController], mcp=mcp)
```

See [MCP tools](/en/guide/mcp) for the full guide.

### Chained Controller functions and multi-app reuse

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# Chained Controller functions must be listed in controllers too
app1 = provide_app(controllers=[top_level_fbv2])

# The same Controller or top-level function can be mounted on multiple apps
app2 = provide_app(controllers=[top_level_fbv2])
```

## How it works

- **Collect declarations first**: decoration never touches a `FastAPI` instance directly; it records configuration and registers tasks:
  - `@Controller(...)` on a class resolves route records in the class and nested `@Prefix` blocks, creates the controller instance and registers an `include_router` task;
  - top-level `@Get` and friends register a `mount_to(app)` task;
  - chained `@Controller(...).get(...)` on a function attaches the route record to that `Controller` and registers an `include_router` task for the function;
  - `@MCPTool()` only marks the route record and registers an MCP registration task.
- **`provide_app` mounts everything**: when `app` is omitted it creates a standard `FastAPI()`; when provided it only mounts onto it and never replaces it. It then iterates `controllers` and emits the registered tasks by object id, mounting routes, `use_dep` dependencies/middleware and MCP tools in one pass. Class views are instantiated and endpoints wrapped with dependencies/middleware; top-level functions mount directly on the app; chained `Controller` functions mount through their `Controller`'s `include_router`. Views not listed in `controllers` are never emitted.
- **Lazy MCP creation**: when an MCP registration task runs and no `mcp` was passed explicitly, it calls `app.mcp()` to create a FastMCP instance with the default `/mcp` endpoint; later tools in the same app reuse that instance, and nothing is created when there is no `@MCPTool`. An explicitly passed `mcp` is used as-is and never auto-created.
- **Multi-app reuse**: tasks are registered per controller/function object, so the same Controller class or top-level function passed to multiple `provide_app` calls is mounted on each app.

## Notes

- `controllers` is explicit registration, not auto-scanning; listed classes/functions must have been imported or they will not be mounted.
- When no `mcp` is passed explicitly, multiple `MCPTool` decorators in one app share one auto-created FastMCP instance and the same `/mcp` endpoint.
- The same Controller class or top-level function can be passed to multiple apps; routes are mounted on each.
- Functions decorated with chained `@Controller(...).get(...)` must also be listed in `controllers`, otherwise their `Controller` is not included.
- `provide_app` never replaces the passed `app` or alters its existing lifespan, exception handlers, CORS, etc.; it only appends routes/middleware/tools.
- When combining `@MCPTool()` with a route decorator, `MCPTool` must be the outer decorator (the inner one records the route first).
