# MCP Tools

`MCPTool` exposes Controller HTTP routes as [MCP](https://modelcontextprotocol.io/) tools in two ways, both backed by FastAPI's official FastMCP integration (the same engine as `app.mcp()`):

| Mode | Decorator | Schema source | Execution on MCP calls |
| --- | --- | --- | --- |
| endpoint | `@MCPTool.endpoint(...)` | Function signature | Calls the Python function directly |
| route | `@MCPTool.route(...)` | The route's OpenAPI | Calls the FastAPI route through an internal HTTP request |

Endpoints without a decorator stay plain HTTP routes. Both decorators must sit **outside** the HTTP route decorator; reversing the order emits a warning and registers nothing.

> Verified against FastAPI `0.169.1` + `fastmcp>=4.2.11`.

## Installation

```bash
pip install "fastapi-boot[mcp]"
```

`MCPTool` lives in `fastapi_boot.mcp_utils`; importing it without `fastmcp` installed fails.

## endpoint mode

```python
from fastapi_boot import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint()
    @Get('/all')
    async def get_all_books(self):
        return [{'name': 'Three Kingdoms'}]


app, mcp = provide_app(controllers=[BookController])
```

- An MCP call runs the Python function directly, without FastAPI dependency resolution or an HTTP route.
- The tool name defaults to the method name (**without** the Controller prefix), and the docstring becomes the tool description.
- The parameters match FastMCP `tool()`: `name`, `description`, `tags`, `timeout`, `auth` and more; see the [MCPTool API](/en/api/mcp/mcp-tool) for the full list.

### Custom tool name and parameters

```python
@MCPTool.endpoint('get_all_books', description='Return every book', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` falls back to the docstring. `MCPTool.endpoint` is a decorator factory: its first positional argument is a name string only — there is no native `tool(name_or_fn)` function branch.

### Top-level functions

```python
@MCPTool.endpoint()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool.endpoint()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

The tool name is the **function name**, and the HTTP path joins the Controller prefix with the decorator path (`.post()`, `.put()`, `.delete()`, `.api_route()` work the same way).

## route mode

```python
from fastapi import HTTPException, Request
from pydantic import BaseModel

from fastapi_boot import Controller, Get
from fastapi_boot.mcp_utils import MCPTool

API_KEY = 'demo-api-key'


class OrderUser(BaseModel):
    name: str
    age: int
    friends: list['OrderUser']


@Controller('/mcp/order', tags=['MCP'])
class OrderController:
    @MCPTool.route()
    @Get('/get', operation_id='order_get')
    def get_order(self, a: str, request: Request, user: OrderUser):
        """An MCP tool generated from an OpenAPI route."""
        if request.headers.get('X-API-Key') != API_KEY:
            raise HTTPException(status_code=401, detail='Invalid X-API-Key')
        return {'a': a, 'user': user}
```

- **The tool name defaults to the OpenAPI `operationId`**: set it with `@Get('/get', operation_id='order_get')`; when omitted FastAPI generates it; it can also be overridden with `@MCPTool.route(name='...')`. `name` falls back with `or`, so an empty string `''` is the same as not passing it and never yields an empty tool name.
- **The description defaults to the route docstring / summary** and can be overridden with `@MCPTool.route(description='...')`.
- **The schema comes from OpenAPI**: query, path and header parameters plus `requestBody` fields map to tool inputs; Pydantic request bodies are flattened into fields (`user` above becomes `name`, `age`, `friends`).
- `Request`, `Header` and other HTTP context are injected by FastAPI in the internal request and are not tool inputs.
- Parameters match endpoint mode, **except `run_in_thread` and `timeout`**.
- The route must appear in OpenAPI (`include_in_schema=True`); with `False` the tool is **silently not registered** (a framework limitation with no warning).

### Request headers and authentication

Route tools still run inside the FastAPI app, so normal HTTP authentication and dependency injection are available — but that protects **tool execution**, not the MCP endpoint itself.

- When reading a custom header from `request.headers`, the MCP client must send that header on the MCP request. FastMCP forwards custom headers (such as `X-API-Key`) to the internal request but does not forward `Authorization` or `Cookie` by default.
- A FastAPI `Header()` parameter becomes part of the tool schema, so the client passes it as a tool argument; this puts credentials in arguments and logs.
- To protect the whole MCP endpoint (`initialize`, `tools/list`, `tools/call`), use `app.mcp(auth=...)` for MCP-level authentication instead of relying only on a controller HTTP check.

The `api_showcase` app1 `src/mcp/route_mode.py` example uses `use_dep`, `Depends` and a Pydantic request body (`OrderUser`); it shows the complete setup.

## The `mcp` parameter: when to pass it explicitly

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: the first MCP tool registration lazily calls `app.mcp()`, mounting the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created when there are no tools, in which case `provide_app` returns `mcp` as `None`.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is and never auto-created; route tools mount on the same instance too.

> `app.mcp()` succeeds only once: FastAPI raises `ValueError` when the `/mcp` route already exists. If the app has `@MCPTool` endpoints, `provide_app` lazily creates `/mcp`, so a later `app.mcp()` raises. Create a custom instance before `provide_app` and pass it in; otherwise use the `mcp` returned by `provide_app` instead of calling `app.mcp()` again.

```python
from fastapi import FastAPI
from fastapi_boot import provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


_, mcp = provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## endpoint vs route mode

| | endpoint mode | route mode |
| --- | --- | --- |
| Tool source | Function signature | The route's OpenAPI |
| Tool inputs | Parameters (`Query()` / `Body()` / plain params all enter the schema; request body models are flattened into fields) | OpenAPI params: query/path/header + request body fields (models are flattened) |
| Request context | No HTTP context (`Request`, `Header`, cookies, `UploadFile` are plain inputs or raise) | `Request` / `Header` etc. are injected by FastAPI in the internal request |
| Deep dependencies | Dependency function parameters must resolve on the FastAPI/parseable side: none, defaults, or double `Depends`; `Query` / `Path` / `Request` parameters raise | Normal HTTP dependency resolution, no such limits |
| Tool output | No `outputSchema` | `outputSchema` generated from `response_model` |
| Execution | Calls the Python function directly | Internal HTTP request to the same FastAPI app |
| Tool name | Function name or `name` | OpenAPI `operationId` (set via `operation_id`, or overridden with `name`) |
| FastMCP tool params | Supports `name`, `tags`, `description`, `timeout`, etc. | Also supported, except `run_in_thread` and `timeout` |

### How dependencies (`Depends`) differ

**endpoint mode**: MCP calls do not go through FastAPI's dependency resolution; dependencies are resolved by FastMCP.

- Dependencies declared with `use_dep` automatically receive a FastMCP `Depends`; no extra work is needed.
- A FastAPI `Depends` written on an endpoint parameter is **not** converted automatically; declare `fastmcp.dependencies.Depends` on the same parameter as well, otherwise the parameter is treated as a plain input.
- A dependency function's parameters must resolve on the MCP side: none, a parameter with a default (FastMCP runs it with the default), or a parameter that declares a dependency via double `Depends`. A parameter without a default that FastMCP cannot resolve (for example one annotated with `Query()`, `Path()`, `Body()` or `Request` and no default) makes the MCP call raise.
- Parameters of a `use_dep` dependency function never enter tool inputs, so the client cannot pass them.

```python
@Controller('/mcp')
class MCPController:
    # use_dep: the framework appends the fastmcp Depends automatically
    offset = use_dep(get_offset)

    @MCPTool.endpoint()
    @Get('/endpoint')
    def endpoint_mode(self, a: int):
        return {'a': a, 'offset': self.offset}

    # FastAPI Depends on a parameter: declare the fastmcp Depends as well
    @MCPTool.endpoint()
    @Get('/both')
    def both(self, x: Annotated[int, Depends(fn), MCPDepends(fn)]):
        ...
```

**route mode**: the MCP call goes through an internal FastAPI HTTP request, so dependencies are resolved by FastAPI's normal HTTP rules.

- `use_dep` and `Depends` both resolve through FastAPI; no FastMCP `Depends` is required.
- Dependency parameters are described by OpenAPI and appear in tool inputs when needed (e.g. `step: int = 2` maps to an optional input); `Request`, `Header` and other HTTP context are injected by FastAPI and stay out of tool inputs.
- Dependency function parameters are not subject to the endpoint-mode limits above — `Query()`, `Path()`, `Body()`, `Request` and the like all resolve normally.

See the [use_dep API](/en/api/di/use-dep) for declaration and isolation rules.

## Limitations and security

- **endpoint-mode inputs should use types that tool arguments can express** (e.g. scalars or Pydantic `BaseModel` data models supported by FastMCP); HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls and cannot be used as input types.
- **route mode supports HTTP context, but the MCP endpoint remains public by default**: protect `tools/list` and tool execution with `app.mcp(auth=...)`; controller HTTP auth cannot replace it.
- By default every tool is open to anyone who can reach the MCP endpoint. Separate side-effecting tools from read-only ones; set `FASTAPI_PUBLIC_URL` for public domains.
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
- [MCPTool API](/en/api/mcp/mcp-tool): full parameter list and behavior boundaries
- [Dependency Injection](/en/guide/dependency-injection): using Service singletons inside tools
