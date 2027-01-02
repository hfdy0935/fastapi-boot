# provide_app

Creates and assembles the `FastAPI` instance — the single mounting entry point for views and MCP tools.

## Signature

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> tuple[FastAPI, FastMCP | None]
```

## Parameters

| Parameter     | Type                          | Default | Description                                                                                  |
| ------------- | ----------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None`             | `None`  | An existing `FastAPI`; a new one is created when omitted. When provided, only mounting happens |
| `controllers` | `list[Any]`                   | `[]`    | Controller classes and top-level function views; anything not listed is not mounted (`None` is treated as an empty list) |
| `mcp`         | `FastMCP \| None`             | `None`  | Existing `FastMCP` (usually from `app.mcp()`); lazily created on the first MCP tool when omitted |

## Return value

A `(app, mcp)` tuple:

- `app`: the standard `fastapi.FastAPI` instance;
- `mcp`: the `FastMCP` instance actually in use — an explicitly passed instance is returned as-is, an instance created lazily is returned when the app has MCP tools, and `None` when the app has no MCP tools.

## Example

```python
from fastapi import FastAPI
from fastapi_boot import provide_app

# Create a new app
app, _ = provide_app(controllers=[UserController])

# Or pass an instance with lifespan / exception handlers already configured
app, _ = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

See [Getting Started](/en/guide/) for a complete mixed example.

### MCP tools

```python
from fastapi import FastAPI
from fastapi_boot import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint()  # Order: MCPTool is the outer decorator
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# Without mcp: created lazily on the first MCP tool, default endpoint /mcp; the returned mcp is that instance
app, mcp = provide_app(controllers=[BookController])

# Or pass an explicit FastMCP instance with a custom path
app = FastAPI()
mcp = app.mcp('/assistant')
app, mcp = provide_app(app=app, controllers=[BookController], mcp=mcp)
```

See [MCP tools](/en/guide/mcp) for the full guide.

### Chained Controller functions and multi-app reuse

```python
from fastapi_boot import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# Chained Controller functions must be listed in controllers too
app1, _ = provide_app(controllers=[top_level_fbv2])

# The same Controller or top-level function can be mounted on multiple apps
app2, _ = provide_app(controllers=[top_level_fbv2])
```

## Notes

- `controllers` is explicit registration, not auto-scanning; listed classes/functions must have been imported or they will not be mounted. Decorators only record declarations; `provide_app` mounts routes, `use_dep`, middleware and MCP tools by iterating `controllers`.
- When no `mcp` is passed explicitly, multiple MCP tools in one app share one auto-created FastMCP instance and the same `/mcp` endpoint. **Only when the app has endpoints decorated with `@MCPTool`** does the framework lazily call `app.mcp()` during `provide_app`; after that, do not call `app.mcp()` on the same app — FastAPI raises `ValueError` because the `/mcp` route already exists; use the `mcp` returned by `provide_app` instead. When there are no MCP tools at all, `provide_app` does not create `/mcp`: the first `app.mcp()` succeeds and only the second raises `ValueError`. Create a custom instance before `provide_app` and pass it via `mcp=`.
- The Controller that owns `@MCPTool.route()` tools belongs in `controllers`, the same as ordinary routes.
- The same Controller class or top-level function can be passed to multiple apps; routes are mounted on each.
- Functions decorated with chained `@Controller(...).get(...)` must also be listed in `controllers`, otherwise their `Controller` is not included.
- `provide_app` never replaces the passed `app` or alters its existing lifespan, exception handlers, CORS, etc.; it only appends routes/middleware/tools.
- When combining `@MCPTool.endpoint()` / `@MCPTool.route()` with a route decorator, `MCPTool` must be the outer decorator (the inner one records the route first).
