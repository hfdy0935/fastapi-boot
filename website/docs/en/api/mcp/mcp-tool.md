# MCPTool

Decorator factory that registers a Controller HTTP route as an MCP tool. Requires `fastapi-boot[mcp]`. See the [MCP Tools guide](/en/guide/mcp) for a quick start.

## Signature

```python
MCPTool(
    name: str | None = None,
    *,
    version: str | int | None = None,
    title: str | None = None,
    description: str | None = None,
    icons: list[mcp_types.Icon] | None = None,
    tags: set[str] | None = None,
    output_schema: dict[str, Any] | EllipsisType | None = ...,
    annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    app: AppConfig | dict[str, Any] | bool | None = None,
    task: bool | TaskConfig | None = None,
    timeout: float | None = None,
    auth: AuthCheck | list[AuthCheck] | None = None,
    run_in_thread: bool = True,
)
```

All other parameters map one-to-one to FastMCP `tool()` keyword arguments.

## Parameters

| Parameter       | Type                                             | Default | Description                                                          |
| --------------- | ------------------------------------------------ | ------- | -------------------------------------------------------------------- |
| `name`          | `str \| None` (positional)                       | `None`  | Tool name; defaults to the function name                             |
| `version`       | `str \| int \| None`                             | `None`  | Tool version                                                         |
| `title`         | `str \| None`                                    | `None`  | Tool title                                                           |
| `description`   | `str \| None`                                    | `None`  | Tool description; the function docstring is used when omitted       |
| `icons`         | `list[mcp_types.Icon] \| None`                  | `None`  | Icons                                                                 |
| `tags`          | `set[str] \| None`                               | `None`  | Tags                                                                 |
| `output_schema` | `dict \| Ellipsis \| None`                       | `...`   | Output schema; `...` auto-generates                                  |
| `annotations`   | `ToolAnnotations \| dict \| None`               | `None`  | MCP annotations                                                       |
| `meta`          | `dict[str, Any] \| None`                         | `None`  | Custom metadata                                                       |
| `app`           | `AppConfig \| dict \| bool \| None`              | `None`  | App configuration                                                    |
| `task`          | `bool \| TaskConfig \| None`                     | `None`  | Task configuration                                                    |
| `timeout`       | `float \| None`                                  | `None`  | Timeout in seconds                                                    |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`          | `None`  | Authorization checks                                                  |
| `run_in_thread` | `bool`                                           | `True`  | Run sync functions in a thread                                       |

## Return value

A route decorator returning the **original function** and marking `is_mcp_tool` on the route record; MCP registration is deferred to `provide_app`. It must be called with parentheses and sit **outside** the HTTP route decorator.

## Example

```python
from fastapi_boot.core import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# Top-level form 1: chained decorator; path = Controller prefix + .get path
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# Top-level form 2: bare @Get with no Controller prefix; the path is the decorator argument
@MCPTool()
@Get('/bare')
def bare_top(q: str):
    ...


app = provide_app(controllers=[BookController, get_book, bare_top])
```

The three forms map to `/book/cnt`, `/mcp1/get`, and `/bare`; both top-level functions must be listed explicitly in `provide_app(controllers=[...])`. See [declaration forms and final paths](#declaration-forms-and-final-paths) below for the full path and endpoint table, and the [guide](/en/guide/mcp#top-level-functions-chained-and-bare-routes) for a quick start.

## How it works

- The decorator marks `is_mcp_tool` on the route record `EndpointRouteRecord` and stores `mcp_tool_params`, returning the original function; class methods are collected when the Controller is resolved, while chained single routes and top-level functions are registered at decoration time — actual registration is deferred to `provide_app`.
- When `provide_app`'s `mcp` is `None`, the first tool registration lazily calls `app.mcp()` to create a FastMCP instance and mount the default `/mcp` endpoint; all tools in the app share that instance, and nothing is created when there are no tools. An explicitly passed `mcp` is used as-is and never auto-created.
- MCP calls do **not** go through FastAPI dependency resolution — an inherent boundary of the official integration ([docs](https://fastapi.tiangolo.com/tutorial/mcp/): global dependencies don't apply to MCP tools either).
- Before registering with FastMCP, the framework adapts the endpoint signature: for FastAPI `Depends` inside `Annotated`, if the dependency function takes no parameters, a FastMCP `Depends` is appended so **parameterless `use_dep` is dual-registered**; parameterized dependencies cannot be dual-registered and degrade to plain tool inputs. See [how use_dep dependencies behave on MCP](#how-use_dep-dependencies-behave-on-mcp) below.

## Cases and boundaries

### Declaration forms and final paths

| Form | HTTP path | MCP endpoint | Tool name |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | function/`name` |
| Chained `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | function name |
| Bare `@Get('/bare')` top-level function | `/bare` | `/mcp` | function name |
| Sub-app `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | function name |
| Custom `app.mcp('/assistant')` | same | `/assistant` | function name |

- The tool name defaults to the function name (**without** the Controller prefix); the docstring becomes the tool description, and `description` falls back to the docstring when omitted.
- For the chained form the tool name is the function name, and the HTTP path joins the Controller prefix with the decorator path; `.post()`, `.put()`, `.delete()`, `.api_route()` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** to run mounting and registration at startup; class methods are collected with the Controller automatically.
- **WebSocket routes are never registered as tools**: stacking `@MCPTool()` on a `@WS()` method or `.websocket(...)` only emits an `invalid MCP decorator usage` startup warning; the WebSocket route still works and other HTTP tools in the class are unaffected. Invalid placement (a non-route function, etc.) warns the same way and registers nothing.
- **Decorator order matters**: `@MCPTool()` must sit above `@Get()` / `@Post()`; reversing it emits an `invalid MCP decorator usage` warning and registers nothing.

### How use_dep dependencies behave on MCP

MCP calls do **not** go through FastAPI dependency resolution — an inherent boundary of the official integration ([docs](https://fastapi.tiangolo.com/tutorial/mcp/): global dependencies don't apply to MCP tools either).

**Parameterless dependencies** are dual-registered on the FastAPI and FastMCP sides: they run on MCP calls and their result is injected into `self.config`, without appearing as tool inputs:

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

**Parameterized dependencies** (`Path()` / `Query()` / `Request`, etc.) cannot be dual-registered: the dependency does not run on direct MCP calls, and the corresponding parameter degrades to a plain client-supplied tool input:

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

| Scenario | HTTP | MCP |
| --- | --- | --- |
| Missing book | Dependency raises `404` | Dependency not run; no check |
| Parameter source | Path `/book/{name}` | Tool input, supplied by client |
| Auth / `Request` | Resolves normally | Not applied; raw call |

See the [use_dep API](/en/api/di/use-dep) and [Shared Dependencies guide](/en/guide/common-dependency) for `use_dep` declaration, isolation and dual-registration rules.

### Error masking

FastMCP masks tool exception details by default; clients typically see only `Error calling tool '<name>'`, while the full traceback goes to server logs. Return business errors explicitly by catching inside the tool and returning a structured result.

### Custom mcp instance and endpoint

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: no setup needed. When the first `@MCPTool()` is registered, the framework lazily calls `app.mcp()`, which mounts the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created if there are no tools.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is without auto-creation; see the [MCP Tools guide: the `mcp` parameter](/en/guide/mcp#the-mcp-parameter-when-to-pass-it-explicitly) for an example.

## Notes

- HTTP routes and MCP tools share the same function declaration; endpoints without `MCPTool` are not registered.
- Must be called with parentheses and sit **outside** the HTTP route decorator; MCPTool is a decorator factory whose first positional argument is a name string only — there is no native `tool(name_or_fn)` function branch.
- When no `mcp` instance is passed, one is created automatically and shared on the same `/mcp` endpoint; an explicit instance is used as-is (see [custom mcp instance and endpoint](#custom-mcp-instance-and-endpoint)).
- Top-level functions (chained or bare `@Get`) must be listed explicitly in `provide_app(controllers=[...])`.
- MCP calls bypass FastAPI dependency resolution; parameterized `use_dep` is not dual-registered. See [how use_dep dependencies behave on MCP](#how-use_dep-dependencies-behave-on-mcp) and the [use_dep API](/en/api/di/use-dep).
- Inputs should be scalars or Pydantic models the client can provide: HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls.
- By default every tool is open to anyone who can reach the endpoint, and global `dependencies` do not apply; protect public deployments with `app.mcp(auth=...)` — see [MCP Tools guide: limitations and security](/en/guide/mcp#limitations-and-security).
