# MCP Tools

`@MCPTool()` registers selected HTTP endpoints as [MCP](https://modelcontextprotocol.io/) tools using FastAPI's official FastMCP integration (the same engine as `app.mcp()`), without duplicating function definitions. Endpoints without the decorator stay plain HTTP routes.

> Verified against FastAPI `0.169.1` + `fastmcp>=4.2.11`.

## Installation

```bash
pip install "fastapi-boot[mcp]"
```

`MCPTool` lives in `fastapi_boot.mcp_utils`; importing it without `fastmcp` installed fails.

## Basic usage

Stack `@MCPTool()` **above** the HTTP decorator on a `@Controller` method:

```python
from fastapi_boot.core import Controller, Get, Post, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @Post()
    async def add_book(self, book: BookDTO):
        ...

    @Get('/cnt')
    async def get_book_cnt(self):
        ...

    @MCPTool()
    @Get('/all')
    async def get_all_books(self):
        ...


app = provide_app(controllers=[BookController])
```

Only decorated methods are registered. **The order matters**: `@MCPTool()` must be the outer decorator; reversing it emits an `invalid MCP decorator usage` warning and no tool is registered.

The tool name defaults to the method name (**without** the Controller prefix), and the docstring becomes the tool description.

### The `mcp` parameter: when to pass it explicitly

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: no setup needed. When the first `@MCPTool()` is registered, the framework lazily calls `app.mcp()`, which mounts the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created if there are no tools.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is:

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app
from fastapi_boot.mcp_utils import MCPTool

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## Custom tool name and parameters

The first positional argument is the tool name; other parameters mirror FastMCP `tool()` — see the [MCPTool API](/en/api/mcp/mcp-tool) for the full list:

```python
@MCPTool('get_all_books', description='Return every book', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` falls back to the docstring. MCPTool is a decorator factory: its first argument is a name string only — there is no native `tool(name_or_fn)` function branch.

## Top-level functions: chained and bare routes

```python
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- The tool name is the **function name**; the HTTP path is the Controller prefix joined with the decorator path. `.post()`, `.put()`, `.delete()`, `.api_route()` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** to run mounting and registration at startup; class methods are collected with the Controller automatically.

## Final paths and endpoints (verified)

See the [MCPTool API: declaration forms and final paths](/en/api/mcp/mcp-tool#declaration-forms-and-final-paths) for the table mapping each declaration form to its HTTP path, MCP endpoint and tool name.

## How use_dep dependencies behave on MCP

MCP calls do not go through FastAPI dependency resolution: parameterless dependencies are dual-registered on the FastAPI and FastMCP sides, while parameterized dependencies are not dual-registered and degrade to plain tool inputs. See [MCPTool API: how use_dep dependencies behave on MCP](/en/api/mcp/mcp-tool#how-use_dep-dependencies-behave-on-mcp) for full details, examples and the comparison table; see the [use_dep API](/en/api/di/use-dep) for declaration and isolation rules.

## Error masking

FastMCP masks tool exception details by default; clients typically see only `Error calling tool '<name>'`, while the full traceback goes to server logs. Catch errors inside the tool and return a structured result when business errors must reach the client; see [MCPTool API: error masking](/en/api/mcp/mcp-tool#error-masking) for details.

## Limitations and security

- **Inputs should be scalars or Pydantic models the client can provide**: HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls.
- **By default every tool is open to anyone who can reach the endpoint**, and global `dependencies` do not apply. Protect public deployments with `app.mcp(auth=...)` rather than HTTP auth inside `use_dep`; separate side-effecting tools (create/update/delete, payments, messages) from read-only ones; set `FASTAPI_PUBLIC_URL` for public domains.
- For behavior boundaries such as WebSocket routes not being registered, decorator order and invalid placement, see [MCPTool API: cases and boundaries](/en/api/mcp/mcp-tool#cases-and-boundaries).

## Debugging and verification

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

Troubleshooting:

1. Check `/docs` for HTTP routes and parameters.
2. `fastmcp list` to confirm tool names and schema.
3. Read server logs for internal exceptions (client details are masked).

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): `use_dep` declaration, isolation and dual registration
- [Sub-applications](/en/guide/subapp): MCP endpoint paths under `mount`
- [MCPTool API](/en/api/mcp/mcp-tool): full parameter list, how it works and behavior boundaries
- [Dependency Injection](/en/guide/dependency-injection): using Service singletons inside tools
