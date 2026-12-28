# Getting Started

FastAPI Boot is a **declarative assembly layer for FastAPI**: describe routes, dependencies, middleware and MCP tools with decorators, then let `provide_app` mount everything. It does not replace FastAPI — what you get back is a standard `FastAPI` instance, so native capabilities (`mount`, `add_middleware`, exception handlers, lifespan, OpenAPI) all keep working.

## Requirements

- Python `>= 3.11`
- FastAPI `>=0.169` (docs and development verified against **0.169.1**), Pydantic `>=2.14`
- Installing the package brings in `fastapi`, `pydantic` and `uvicorn`

## Installation

```bash
pip install fastapi-boot
# or
uv add fastapi-boot
```

Optional extras:

| Extra                | Contents                                       |
| -------------------- | ---------------------------------------------- |
| `[mcp]`              | `fastmcp>=4.2.11`, MCP tool registration       |
| `[db]`               | Tortoise ORM + SQLite driver                   |
| `[db-mysql]`         | Tortoise ORM + MySQL driver                    |
| `[db-postgresql]`    | Tortoise ORM + PostgreSQL driver               |
| `[db-all]`           | All database drivers                            |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## Core mental model: collect first, mount later

One thread to the whole library: **decorators only record declarations; `provide_app` performs the actual mounting.**

```text
Writing code (import time)            Starting the app (provide_app)
──────────────────────────            ──────────────────────────────
@Get / @Controller                    Mount routes, dependencies,
@use_dep / middleware / @MCPTool   middleware and MCP tools
        │                                    │
        └──── records (never touches FastAPI) ──► standard FastAPI instance
```

Therefore:

1. Decorators do not register routes immediately; they only record configuration.
2. `provide_app(controllers=[...])` mounts everything in one pass.
3. **Every view you use must be listed in `controllers`**, otherwise it stays inactive.

This lets Controllers live in arbitrary modules and be assembled centrally, similar to the Spring/NestJS scan-and-assemble idea.

### What happens to one request

```text
HTTP request
  → route matching
  → global / layer middleware (onion model)
  → FastAPI dependency resolution (use_dep runs here)
  → Controller method
  → response serialization (native FastAPI)
```

## Minimal example

Create `main.py`:

```python
import uvicorn
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app


# FBV: function-based view mounted directly on the app
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# FBV: mounted on a Controller, sharing its prefix
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV: class-based view (recommended)
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


# Every view must be registered here or it will not be mounted
app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

Resulting endpoints: `GET /r1`, `GET /r2`, `GET /r3/1`, `POST /r3/2`.

Open `http://127.0.0.1:8000/docs` for the auto-generated docs.

## Choosing a view style

| Style                                  | Route prefix              | Holds instance state | Best for                          |
| -------------------------------------- | ------------------------- | -------------------- | --------------------------------- |
| `@Get('/x')` on a module-level function | none                      | No                   | Standalone utility endpoints      |
| `@Controller('/api').get('/x')`         | that instance's prefix    | No                   | One endpoint needing prefix/MCP   |
| `@Controller('/user')` on a class       | class prefix, nestable    | Yes (one instance, shared by all requests) | Groups of endpoints, recommended  |

Guidance:

- Use **one `@Controller` class per business module**; put the prefix on the class and let methods own their paths.
- Top-level and chained styles suit stateless lightweight endpoints and single-endpoint MCP exposure.
- Mix all three; split services with `app.mount` when needed (see [Sub-applications](/en/guide/subapp)).

## Important path-prefix convention

- **Keep the `Controller` prefix to one path segment**, e.g. `/user`, `/book` — this is the shape used throughout the examples and works correctly.
- For deeper paths (e.g. `/admin/v1/...`), use `@Prefix('/v1')`; **do not** write a multi-segment prefix on `Controller('/admin/v1')`, because the current implementation duplicates the path.
- Do not end a prefix with `/`.
- The chained form `@Controller('/a/b').get('/x')` is not affected, but for consistency prefer "single-segment Controller prefix + `@Prefix`".

See [Path assembly rules and verified edge cases](/en/guide/routing#path-assembly-rules-and-verified-edge-cases) for the full matrix.

## Scaffolding with the CLI

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| Option     | Default   | Description                                              |
| ---------- | --------- | -------------------------------------------------------- |
| `--name`   | `demo`    | Controller name; also determines the generated file path |
| `--host`   | `127.0.0.1` | Bind host                                               |
| `--port`   | `8000`    | Listen port                                              |
| `--reload` | off       | Enable auto-reload                                       |

Generated layout:

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

Run `python main.py` from the project root. The command exits with an error if `main.py` or the same-named Controller file already exists.

## Best practices

1. Organize Controllers by business module (`controller/user.py`, `controller/order.py`), one class per module, and register them centrally in `provide_app(controllers=[...])`.
2. Keep an explicit `controllers` list rather than relying on implicit scanning.
3. Use native FastAPI for cross-cutting concerns (CORS, GZip, lifespan, exception handlers) on the returned app; reserve `use_http_middleware` / `use_dep` for layer-scoped logic.
4. Use `use_dep` for request-context values and `@Injectable` for business singletons — see [Dependency Injection](/en/guide/dependency-injection) and [Shared Dependencies](/en/guide/common-dependency).

## Known limitations and open issues

The following issues remain in the current version. Some are inherent to FastAPI/FastMCP upstream and affect the official integration as well:

1. **Multi-segment Controller prefixes duplicate the path** (`Controller('/a/b')` + `/x` yields `/a/b/b/x`). Use a single-segment prefix with nested `@Prefix`, or the chained form. See [routing edge cases](/en/guide/routing#path-assembly-rules-and-verified-edge-cases).
2. **`MCPTool` must use parentheses and sit outside the route decorator**; otherwise it warns `invalid MCP decorator usage` and no tool is registered. Top-level functions (chained or bare `@Get`) must also be listed in `provide_app(controllers=[...])`. See [MCP limitations](/en/guide/mcp#top-level-functions-and-websocket-limitations).
3. **MCP tool calls do not go through FastAPI dependency resolution**: parameterized `use_dep` (`Path`/`Query`/`Request`) does not run on MCP and degrades to client-supplied arguments. The official FastAPI MCP integration has the same boundary.
4. **FastMCP masks tool error details** by default; clients see a generic error while full traces stay in server logs.
5. **Layer HTTP middleware does not apply to parameterized routes** such as `/user/{name}` (routing itself works). Use native `dependencies` or global middleware. See [matching rules](/en/guide/middleware#matching-rules).
6. **MCP has no authentication by default**: for public deployment use `app.mcp(auth=...)` and similar FastMCP auth.
7. **Async endpoints reading `self.<use_dep>` have a concurrency window**: the Controller is one shared instance; reading only after the first `await` may see another request's value. Capture it into a local variable before the first `await`, or use a native `Depends` parameter. See [concurrency note](/en/guide/common-dependency#concurrency-on-the-shared-instance).

## Next steps

- [Routing & Views](/en/guide/routing): declaration styles, parameters, `@Prefix`, WebSocket, path edge cases
- [Dependency Injection](/en/guide/dependency-injection): `@Injectable`, `@Bean`, `inject`, attribute injection
- [Shared Dependencies](/en/guide/common-dependency): `use_dep` and layer isolation
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split by business and assemble with `mount`
- [MCP Tools](/en/guide/mcp): expose selected Controller endpoints as MCP tools
- [Tortoise Helpers](/en/guide/tortoise): declarative raw SQL
- [All API](/en/api/): exports and parameter reference
