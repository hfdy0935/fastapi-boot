# MCPTool

Decorator collection that registers Controller HTTP routes as MCP tools. It has two modes, `endpoint` and `route`; both require `fastapi-boot[mcp]`. See the [MCP Tools guide](/en/guide/mcp) for a quick start.

## Signature

```python
# @classmethod; parameters map one-to-one to FastMCP tool() keyword arguments
MCPTool.endpoint(
    name: str | None = None,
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

# @classmethod; same parameters as endpoint except run_in_thread and timeout
MCPTool.route(
    name: str | None = None,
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
    auth: AuthCheck | list[AuthCheck] | None = None,
)
```

Both are `@classmethod` decorator factories; **every parameter can be passed positionally or by keyword**.

## Parameters

The table below applies to `MCPTool.endpoint(...)`; `MCPTool.route(...)` accepts the same parameters except `run_in_thread` and `timeout` (`name` can be the first positional argument):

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
| `timeout`       | `float \| None`                                  | `None`  | Timeout in seconds (**endpoint only**; `route` has no such parameter) |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`          | `None`  | Authorization checks                                                  |
| `run_in_thread` | `bool`                                           | `True`  | Run sync functions in a thread (**endpoint only**; `route` sends async HTTP requests and has no such parameter) |

## Return value

Both methods are route decorators that return the **original function** and mark the registration mode and configuration on the route record; actual MCP registration is deferred to `provide_app`. They must be called with parentheses and sit **outside** the HTTP route decorator.

## Example

```python
from fastapi import Request
from fastapi_boot import Controller, Get, Post, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint('get_book_cnt')
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# endpoint mode: top-level form 1, chained decorator
@MCPTool.endpoint('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# endpoint mode: top-level form 2, bare @Get
@MCPTool.endpoint()
@Get('/bare')
def bare_top(q: str):
    ...


# route mode: tool generated from the HTTP route's OpenAPI
@Controller('/order')
class OrderController:
    @MCPTool.route()
    @Post('/submit')
    def submit(self, a: str, request: Request, payload: PayloadDTO):
        ...


app, mcp = provide_app(
    controllers=[BookController, get_book, bare_top, OrderController]
)
```

The three endpoint-mode forms map to `/book/cnt`, `/mcp1/get`, and `/bare`; both top-level functions must be listed explicitly in `provide_app(controllers=[...])`. See [declaration forms and final paths](#declaration-forms-and-final-paths) below for the full path and endpoint table, and the [guide](/en/guide/mcp#top-level-functions-chained-and-bare-routes) for a quick start.

In route mode, the `PayloadDTO` request-body fields are flattened into tool inputs, while `request` is injected by FastAPI during the internal HTTP request. The tool name comes from the OpenAPI `operationId`.
## Cases and boundaries

### Declaration forms and final paths

| Form | HTTP path | MCP endpoint | Tool name (endpoint mode) |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | function/`name` |
| Chained `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | function name |
| Bare `@Get('/bare')` top-level function | `/bare` | `/mcp` | function name |
| Sub-app `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | function name |
| Custom `app.mcp('/assistant')` | same | `/assistant` | function name |

- In endpoint mode, the tool name defaults to the function name (**without** the Controller prefix); the docstring becomes the tool description, and `description` falls back to the docstring when omitted.
- In route mode, the tool name defaults to the OpenAPI `operationId`; FastAPI generates it when omitted, and setting `operation_id` is recommended for a stable name, or override it with `MCPTool.route(name=...)`.
- For the chained form the tool name is the function name, and the HTTP path joins the Controller prefix with the decorator path; `.post()`, `.put()`, `.delete()`, `.api_route()` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** to run mounting and registration at startup; class methods are collected with the Controller automatically.
- **WebSocket routes are never registered as tools**: stacking `@MCPTool.endpoint()` / `@MCPTool.route()` on a `@WS()` method or `.websocket(...)` only emits an `invalid MCP decorator usage` startup warning; the WebSocket route still works and other HTTP tools in the class are unaffected. Invalid placement (a non-route function, etc.) warns the same way and registers nothing.
- **Decorator order matters**: `@MCPTool.endpoint()` / `@MCPTool.route()` must sit above `@Get()` / `@Post()`; reversing it emits an `invalid MCP decorator usage` warning and registers nothing.
- **Route mode requires the route to appear in OpenAPI** (`include_in_schema=True`). When it is `False` the route is absent from OpenAPI and its MCP tool is **silently not registered** (a framework limitation with no warning) — do not set `include_in_schema=False` on routes you want to expose as MCP tools.
- **Route mode is registered through `provide_app(controllers=[...])` like ordinary routes**: the Controller that owns route tools belongs in `controllers`.
- **Parameter overrides in route mode**: an explicit `name` / `description` / `tags` etc. overrides the value derived from OpenAPI; omitted values are kept; `output_schema=None` explicitly disables the output schema.
- **Dependencies (`Depends` / `use_dep`)**: in endpoint mode MCP calls do not go through FastAPI dependency resolution and FastAPI global `dependencies` do not apply; `use_dep` is dual-registered with FastMCP `Depends` automatically, while a `Depends` written directly on an endpoint parameter needs `fastmcp.dependencies.Depends` stacked manually. Whether a dependency function's parameters resolve is decided by FastMCP (only no parameters, a default, or a parameter that is itself a dependency resolve; `Query()` / `Path()` / `Body()` / `Request` raise). Route mode goes through a FastAPI HTTP request and resolves per HTTP rules. See [MCP Tools guide: how dependencies (`Depends`) differ](/en/guide/mcp#how-dependencies-depends-differ) for the comparison table and examples.
- Route mode can read `Request` and headers, but MCP endpoint authentication belongs in `app.mcp(auth=...)`; controller HTTP auth only protects tool execution. The current FastMCP integration forwards custom headers such as `X-API-Key`, but not `Authorization` / `Cookie`.

### Custom mcp instance and endpoint

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: no setup needed. The first MCP tool registration lazily calls `app.mcp()`, which mounts the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created when there are no tools — the `mcp` returned by `provide_app` is `None` then.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is without auto-creation, and the returned `mcp` is that instance; both endpoint and route tools use it. See the [MCP Tools guide: the `mcp` parameter](/en/guide/mcp#the-mcp-parameter-when-to-pass-it-explicitly) for an example.
- `app.mcp()` succeeds only once: FastAPI raises `ValueError` when the `/mcp` route already exists. If the app has `@MCPTool` endpoints, `provide_app` lazily creates `/mcp`, so a later call raises; with no MCP tools at all, `provide_app` creates nothing, the first `app.mcp()` succeeds and only the second raises. Create a custom instance before `provide_app` and pass it in; when you have no custom requirements, do not call `app.mcp()` yourself — use the `mcp` returned by `provide_app` when you need the instance.

## Notes

- HTTP routes and MCP tools share the same function declaration; endpoints without an `MCPTool` decorator are not registered.
- Both decorators must be called with parentheses and sit **outside** the HTTP route decorator; the first positional argument of `MCPTool.endpoint` is a name string only — there is no native `tool(name_or_fn)` function branch.
- When no `mcp` instance is passed, one is created automatically and shared on the same `/mcp` endpoint; an explicit instance is used as-is (see [custom mcp instance and endpoint](#custom-mcp-instance-and-endpoint)). The `mcp` returned by `provide_app` is the instance actually in use.
- Top-level functions (chained or bare `@Get`) must be listed explicitly in `provide_app(controllers=[...])`.
- Dependency behavior and the route-mode parameter override rules are covered in [Cases and boundaries](#cases-and-boundaries) and the [use_dep API](/en/api/di/use-dep).
- Inputs in endpoint mode should use types that tool arguments can express (e.g. scalars or Pydantic `BaseModel`): HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls and cannot be used as inputs; route mode supports that HTTP context.
- By default every tool is open to anyone who can reach the endpoint; protect public deployments with `app.mcp(auth=...)` — see [MCP Tools guide: limitations and security](/en/guide/mcp#limitations-and-security). In route mode, controller HTTP auth is not a substitute for MCP-level auth.
