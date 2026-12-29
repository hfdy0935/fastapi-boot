# use_dep

Declares a per-request dependency as a class attribute; the result is written to `self.<attribute name>` at request time.

## Signature

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

## Parameters

| Parameter          | Type                                                                           | Default | Description                                                                                          |
| ------------------ | ------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------- |
| `dependency`       | `Callable \| None`                                                             | —       | Dependency function; internally `Depends(dependency)`, parameters resolved by FastAPI              |
| `use_cache`        | `bool`                                                                         | `True`  | Reuse within one request, aligned with FastAPI                                                       |
| `scope`            | `'function' \| 'request' \| 'lifespan' \| None`                               | `None`  | yield lifecycle; `None` = FastAPI default; `lifespan` requires `use_cache=True`                     |
| `max_concurrency`  | `int \| None`                                                                  | `None`  | Max concurrent calls; shared by the same `use_dep` object across the layer's routes                 |

## Return value

Returns a `Depends` placeholder (typed as `T`) meant to be used only as a class attribute; at request time the framework resolves it and assigns the result to the instance attribute. It cannot be called inside a regular function body to fetch a value.

## Usage

### Basic usage

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

### yield dependencies and scope

`scope` controls the lifecycle of a yield dependency: `function` / `request` / `lifespan`; `None` keeps the FastAPI default, and `lifespan` requires `use_cache=True`.

```python
from fastapi_boot.core import Controller, Get, use_dep


def get_db():
    resource = ...
    try:
        yield resource
    finally:
        ...  # release the resource


@Controller('/user')
class UserController:
    db = use_dep(get_db, scope='request')

    @Get('/')
    def list_users(self):
        return self.db
```

### max_concurrency

`max_concurrency` caps concurrent executions of the dependency; the same `use_dep` object shares the limit across all routes of the layer:

```python
from fastapi_boot.core import Controller, Get, use_dep


def load_report():
    ...


@Controller('/report')
class ReportController:
    data = use_dep(load_report, max_concurrency=5)

    @Get('/')
    def read(self):
        return self.data
```

### HTTP and WebSocket

Works for both HTTP and WebSocket routes; exceptions raised by the dependency (e.g. `HTTPException`) fail the request before the endpoint runs, exactly like native `Depends`.

## How it works

`use_dep(...)` returns a `Depends` placeholder; declaring it as a class attribute does not run the dependency function. At request time the framework resolves the `Depends` attached to each endpoint of the layer and writes the result to `self.<attribute name>`, so every request gets its own value without leaking across `await` or concurrent requests.

## Notes

- Equivalent to native `Depends` on every endpoint of this layer: validation, exceptions, caching, `yield` cleanup and concurrency behavior are identical — the result is read via `self.<name>`.
- It cannot be called inside a regular function body to fetch a value.
- MCP difference: parameterless deps are additionally dual-registered with FastMCP `Depends` and run on MCP calls; parameterized deps are not dual-registered and degrade to plain tool inputs. See the [MCPTool API](/en/api/mcp/mcp-tool#notes) and [MCP dependency behavior](/en/guide/mcp#how-use_dep-dependencies-behave-on-mcp).
