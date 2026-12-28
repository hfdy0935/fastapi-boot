# MCP Tools

The `@MCPTool()` decorator registers **selected** HTTP endpoints of ordinary Controllers as [MCP](https://modelcontextprotocol.io/) tools on demand, using FastAPI's official FastMCP integration (the same engine as `app.mcp()`). You no longer duplicate function definitions. Endpoints without `@MCPTool()` remain plain HTTP routes.

> Verified against FastAPI `0.169.1` + `fastmcp>=4.2.11`.

## Installation

MCP is an optional extra:

```bash
pip install "fastapi-boot[mcp]"
```

This installs `fastmcp>=4.2.11`. Importing `MCPTool` without it fails because `fastmcp` is missing.

## Basic usage: class views

Stack `@MCPTool()` on a method of a normal `@Controller`, **above** the HTTP decorator:

```python
from fastapi_boot.core import Controller, Get, MCPTool, Post, provide_app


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

Only `get_all_books` is registered as an MCP tool in this example; `add_book` and `get_book_cnt` stay plain HTTP endpoints.

> **Decorator order matters**: `@MCPTool()` must be the outer decorator, above `@Get()` / `@Post()`. MCPTool relies on the route record written by the HTTP decorator; reversed order triggers an `invalid MCP decorator usage` warning and no tool is registered.

When `provide_app` receives no `mcp` argument, it lazily calls `app.mcp()` (built into FastAPI) when the first tool is registered — no manual initialization.

Key points:

- **The tool name defaults to the method name** (e.g. `get_all_books`) — it does **not** include the Controller path prefix; MCP clients call tools by name.
- The tool input JSON Schema is generated from the signature; `self` is hidden, and a Pydantic model parameter appears as one object argument.
- The method docstring becomes the tool description; FastMCP uses it to explain the tool to clients — **write clear docstrings**.
- Methods inside nested `@Prefix` blocks can be registered as well (stack `@MCPTool()` in the deeply nested class).
- The root app's MCP endpoint defaults to `/mcp`; if the app is mounted as a sub-app via `app.mount('/app1', ...)`, the endpoint is `/app1/mcp` (each sub-app has its own `app.mcp()` instance).
- Multiple `@MCPTool()` endpoints in one app **share one FastMCP instance and one MCP endpoint**; `/mcp` is never registered twice.

## Custom tool name and parameters

The first positional argument of `MCPTool` is the **tool name** (`name`); the remaining parameters mirror FastMCP `tool()` keyword arguments:

```python
@MCPTool('get_all_books', description='Return every book', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

With no positional argument the tool name falls back to the function name; `name` can also be passed by keyword. Supported parameters:

| Parameter         | Description                                                                 |
| ----------------- | --------------------------------------------------------------------------- |
| `name`            | Tool name (first positional; defaults to the function name; non-ASCII names allowed) |
| `version`         | Tool version                                                                |
| `title`           | Display title                                                               |
| `description`     | Description; falls back to the function docstring when omitted              |
| `icons`           | Icon list (`mcp_types.Icon`)                                                |
| `tags`            | Tag set                                                                     |
| `output_schema`   | Custom output schema; auto-generated from the return annotation by default  |
| `annotations`     | Tool annotations (`ToolAnnotations`: read-only/idempotent, etc.)            |
| `meta`            | Extra metadata dict                                                         |
| `app`             | Tool-level app config (`AppConfig`)                                         |
| `task`            | Async task config (`bool` or `TaskConfig`)                                  |
| `timeout`         | Execution timeout in seconds                                                |
| `auth`            | Tool-level auth check (`AuthCheck` or a list)                               |
| `run_in_thread`   | Run synchronous functions in a thread; default `True`                       |

> Unlike FastMCP's native `tool(name_or_fn, ...)`, MCPTool is a decorator factory: configuration is passed at construction and the function only arrives in `__call__`. The first parameter is therefore a name string only — there is no function branch.
>
> Always use the parenthesized form `@MCPTool()`. Bare `@MCPTool` passes the decorated function into `name` and never registers a tool.

## Top-level functions: chained and bare routes

Module-level functions can also be registered, in two common forms:

```python
# Form 1: chain an HTTP method on a Controller instance
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


# Form 2: use a bare @Get/@Post decorator directly
@MCPTool(description='bare top-level GET')
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- The tool name is the **function name** (`get_book` / `bare_top`), not the path.
- The HTTP path is the Controller prefix joined with the decorator path; a bare `@Get('/bare')` is mounted at the root.
- `.post(...)`, `.put(...)`, `.delete(...)`, `.api_route(...)` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** so startup runs their route-mounting and MCP registration tasks. Class methods are collected automatically with the Controller class:

```python
app = provide_app(controllers=[BookController, get_book, bare_top])
```

## Final paths and endpoints (verified)

| Form                                                    | HTTP path                         | MCP endpoint            | Tool name       |
| ------------------------------------------------------- | --------------------------------- | ----------------------- | --------------- |
| `@Controller('/book')` class + `@MCPTool()` + `@Get('/cnt')` | `/book/cnt`          | `/mcp`                  | function/`name` |
| Chained `@Controller('/mcp1').get('/get')` function     | `/mcp1/get`                       | `/mcp`                  | function name   |
| Bare `@Get('/bare')` top-level function                 | `/bare`                           | `/mcp`                  | function name   |
| Sub-app `app.mount('/app1', app)`                       | `/app1/book/cnt`                  | `/app1/mcp`             | function name   |
| Custom `mcp = app.mcp('/assistant')`                    | same                              | `/assistant` (custom)   | function name   |

> Multi-segment Controller prefixes share the same path limitation as plain `Controller`; see [path assembly edge cases](/en/guide/routing#path-assembly-rules-and-verified-edge-cases). Tool names do not include the prefix and are unaffected.

## How it works

At decoration time `@MCPTool()` reads the route record written by the HTTP decorator and stores the tool parameters on that record. Class methods are adapted and registered when the Controller class is mounted; top-level/chained functions are scheduled as startup tasks. During `provide_app`, the framework obtains (or lazily creates) an `app.mcp()` FastMCP instance and calls `mcp.tool(**params)(fn)` for every marked function. The adapter rewrites the signature: it decodes `use_dep` parameter names and appends FastMCP-side `Depends` for parameterless dependencies, so both runtimes can resolve them.

HTTP and MCP are two runtimes with their own dependency resolution. For parameterless `use_dep`, the same dependency runs on both sides (the "dual registration" described below); parameterized dependencies cannot be resolved on the MCP side.

## Passing a custom FastMCP instance

To coexist with native FastMCP tools (resources, prompts, custom auth), obtain the instance with `app.mcp()` and pass it to `provide_app`:

```python
from fastapi import FastAPI
from fastapi_boot.core import MCPTool, provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


app = provide_app(
    app=app,
    controllers=[BookController],
    mcp=mcp,
)
```

Tools from `@MCPTool()` and native `@mcp.tool` appear under the same MCP endpoint. When `mcp` is provided, `provide_app` never creates another instance.

## How use_dep dependencies behave on MCP

**MCP calls do not go through FastAPI dependency resolution** — an inherent boundary of the official FastAPI MCP integration, not a library defect. The [official docs](https://fastapi.tiangolo.com/tutorial/mcp/) state: "FastAPI dependencies, including global dependencies, don't apply to MCP tools." The framework treats dependencies differently based on whether they take parameters:

### Parameterless dependencies: dual-registered and run on MCP

For parameterless `use_dep` dependencies, the same `Annotated` keeps both FastAPI `Depends` and an added FastMCP `Depends`:

```python
def get_default_config() -> dict:
    return {'a': 1}


@Controller('/book')
class BookController:
    config = use_dep(get_default_config)

    @MCPTool()
    @Get('/cnt')
    async def get_cnt(self):
        return self.config
```

When the tool is called over MCP, FastMCP runs `get_default_config()`, injects the result into `self.config`, and the dependency does **not** appear as a tool input. HTTP behavior matches [Shared Dependencies](/en/guide/common-dependency) exactly.

### Parameterized dependencies: not dual-registered, become plain tool inputs

When the dependency takes parameters (e.g. `Path()`, `Query()`, `Request`), FastMCP cannot obtain those request objects, so the framework skips dual registration. The synthesized parameter is exposed as a **plain tool input**; the dependency function does not run on direct MCP calls:

```python
def ensure_book_exists(name: Annotated[str, Path()]) -> str:
    if not book_service.exist_book(name):
        raise HTTPException(status_code=404, detail='Book Not Found')
    return name


@Controller('/book')
class BookController:
    book_name = use_dep(ensure_book_exists)

    @MCPTool()
    @Get('/{name}')
    async def get_book(self):
        return self.book_service.get_book(self.book_name)
```

HTTP and MCP then differ:

| Scenario            | HTTP                                            | MCP                                          |
| ------------------- | ----------------------------------------------- | -------------------------------------------- |
| Missing book       | Dependency raises `404 Book Not Found`          | Dependency not run; no existence check        |
| Parameter source    | Path `/book/{name}`                             | Tool input (synthesized), supplied by client |
| Auth / UA          | `Request` resolves normally                     | Not applied; effectively a raw call          |

> **The official integration has the same boundary**: its dual-registration example only covers parameterless dependencies. With only FastAPI `Depends()`, FastMCP may expose the parameter as client-supplied input. Never assume request-dependent logic (auth, `Request` context) runs on the MCP side.

## Error masking

FastMCP enables `mask_error_details` by default: exceptions raised in a tool (including the `detail` of `HTTPException`) are not returned verbatim. Clients typically see only:

```text
Error calling tool 'get_book'
```

The full traceback is printed in server logs. To send business error details back to clients, catch inside the tool and return structured errors (or use FastMCP error types) rather than relying on the exception message.

## Top-level functions and WebSocket limitations

- **WebSocket routes are never registered as tools** (FastMCP cannot build a schema for a `WebSocket` parameter). Stacking `@MCPTool()` on a `@WS` method or a chained `.websocket(...)` still registers the WebSocket route normally but emits a startup warning:

  ```text
  invalid MCP decorator usage in <function chat>
  ```

  Mixing WebSocket methods does not affect other HTTP methods in the same class being registered. This is intentional protection: WebSocket methods must not enter the tool list.

- **Invalid placement** (no route record on the function, a mismatched record type, or decorating a plain function) produces the same `invalid MCP decorator usage in <function ...>` warning and no tool is registered. Always stack `@MCPTool()` outside the HTTP route decorator.

- Top-level functions (chained or bare `@Get`) **are supported**, but they must be added to `provide_app(controllers=[...])`; see [Top-level functions](#top-level-functions-chained-and-bare-routes).

## Security and authentication

**By default, anyone who can reach the MCP endpoint can call every tool**, and FastAPI global `dependencies` do not apply to MCP tools (same as official). When exposing publicly:

- Protect the endpoint with a FastMCP auth provider via `app.mcp(auth=...)` (OAuth, custom token verification) — the officially recommended approach;
- Do not rely on HTTP auth inside `use_dep` to protect MCP (parameterized/`Request` dependencies do not run on MCP);
- Separate side-effecting tools (create/update/delete, payments, messages) from read-only tools, or split into multiple MCP instances/endpoints;
- For public deployment set `FASTAPI_PUBLIC_URL` as the official FastAPI docs describe so FastMCP handles Host validation correctly.

## Debugging and verification

Use the FastMCP CLI to list/call tools without an MCP client:

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

Suggested troubleshooting order:

1. Check `/docs` to confirm HTTP routes and parameters.
2. `fastmcp list` to confirm tool names and schema (parameters, required, types).
3. Read server logs for internal exceptions (client details are masked).
4. Confirm dependencies are **parameterless** — parameterized `use_dep` does not run on MCP.
5. For top-level functions, confirm they are listed in `provide_app(controllers=[...])`.

## Known boundaries and open issues

1. **Parameterized `use_dep` is not dual-registered**: `Request`/`Path`/`Query`/auth dependencies do not run on direct MCP calls and degrade to client inputs. This is an inherent difference between the FastAPI and FastMCP dependency systems and affects the official integration too; use `app.mcp(auth=...)` for MCP-side authentication.
2. **WebSocket is not a tool**: intentional design constraint; warnings rather than errors.
3. **Error details are masked** by FastMCP's `mask_error_details`; handle structured errors inside tools.
4. **MCP and HTTP share one function**, so HTTP-only context (headers, cookies, uploaded files) does not exist during MCP calls; design tool inputs around scalar/Pydantic data the client can provide.
5. **Tool methods run on the shared Controller instance**: as on the HTTP side, `self.<use_dep>` read after an async method's first `await` can cross values between concurrent tool calls; capture it into a local before the first `await`, or rely on inputs rather than instance state. See [concurrency on the shared instance](/en/guide/common-dependency#concurrency-on-the-shared-instance).

## Best practices

1. **Docstrings are tool descriptions**: state the purpose in one sentence and clarify parameters/returns so AI clients select the right tool; `description` can override them explicitly.
2. **Keep inputs simple and serializable**: prefer scalars, `str`/`int`/`bool` and Pydantic models; avoid `Request`, `WebSocket`, `UploadFile`.
3. **Separate reads from writes and make writes idempotent**: name side-effecting tools clearly (`add_book`, `delete_book`); use idempotency keys for critical operations.
4. **Reuse parameterless dependencies for shared config** (fixed config, pools); put auth on FastMCP `auth`, not request-level deps.
5. **Keep tool names stable**: clients call by name, so renaming is a breaking change; use `name`/`version` or path-level naming when versioning.
6. **One business domain per Controller** with focused `@Prefix` blocks; split MCP instances when the tool count grows.

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): `use_dep` declaration, isolation and dual-registration
- [Sub-applications](/en/guide/subapp): MCP endpoint paths under `mount`
- [All API](/en/api/#mcptool): `MCPTool` and the `mcp` parameter of `provide_app`
- [Dependency Injection](/en/guide/dependency-injection): using Service singletons inside tool methods
