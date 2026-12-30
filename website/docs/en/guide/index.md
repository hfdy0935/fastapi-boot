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

| Extra             | Contents                                 |
| ----------------- | ---------------------------------------- |
| `[mcp]`           | `fastmcp>=4.2.11`, MCP tool registration |
| `[db]`            | Tortoise ORM + SQLite driver             |
| `[db-mysql]`      | Tortoise ORM + MySQL driver              |
| `[db-postgresql]` | Tortoise ORM + PostgreSQL driver         |
| `[db-all]`        | All database drivers                     |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## Minimal example (mixing with native FastAPI)

fastapi-boot is not a separate framework, and you do not have to convert every route to a `@Controller`. Create `main.py`, use `provide_app` to create a standard `FastAPI` instance and mount fastapi-boot views, then keep adding native routes and `APIRouter`:

```python
import uvicorn
from fastapi import APIRouter
from fastapi_boot.core import Controller, Get, provide_app


# 1. fastapi-boot Controller
@Controller('/boot', tags=['FastAPI Boot'])
class BootController:
    @Get('/hello')
    def hello(self):
        return {'from': 'fastapi-boot'}


# 2. Use provide_app to create the FastAPI instance and mount fastapi-boot views
app = provide_app(controllers=[BootController])


# 3. Add native FastAPI routes afterwards (same path, different prefix)
@app.get('/native/hello', tags=['FastAPI'])
def native_route():
    return {'from': 'fastapi'}


# 4. Native APIRouter still works as usual
router = APIRouter(prefix='/native-router', tags=['FastAPI'])


@router.get('/hello')
def router_hello():
    return 'pong'


app.include_router(router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

Resulting endpoints: `GET /boot/hello`, `GET /native/hello`, `GET /native-router/hello` — same path, different prefix.

Swagger UI groups endpoints from both frameworks by `tags`:

![Swagger UI grouping FastAPI and FastAPI Boot endpoints by tags](/swagger-mixed.png)

Open `http://127.0.0.1:8000/docs` for the auto-generated docs.

Notes:

- Native `@app.get`, `APIRouter`, `include_router`, `mount`, lifespan, exception handlers, CORS and `add_middleware` all keep working and do not need to be listed in `controllers`.
- fastapi-boot views declared with `@Get` / `@Controller` etc. must be passed to `provide_app(controllers=[...])`; `use_dep`, layer middleware and `@MCPTool()` only apply to those fastapi-boot views.
- The example creates the app with `provide_app()` first and adds native routes afterwards; you can also configure an existing `FastAPI` instance first and then call `provide_app(app=app, controllers=[...])`.
- Native routes keep using native FastAPI `Depends`, middleware and dependency resolution; fastapi-boot does not take them over.

## Core mental model: collect first, mount later

Now that you've seen the example, here is the mechanism behind it. One thread to the whole library: **decorators only record declarations; `provide_app` performs the actual mounting.**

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

For the optional `app`, `controllers` and `mcp` parameters of `provide_app`, plus its implementation principle and boundaries, see [provide_app](/en/api/application/provide-app).

## Scaffolding with the CLI

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| Option     | Default     | Description                                              |
| ---------- | ----------- | -------------------------------------------------------- |
| `--name`   | `demo`      | Controller name; also determines the generated file path |
| `--host`   | `127.0.0.1` | Bind host                                                |
| `--port`   | `8000`      | Listen port                                              |
| `--reload` | off         | Enable auto-reload                                       |

Generated layout:

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

Run `python main.py` from the project root. The command exits with an error if `main.py` or the same-named Controller file already exists.

## Next steps

- [Routing & Views](/en/guide/routing): declaration styles and view selection, parameters, `@Prefix`, WebSocket, path edge cases
- [Dependency Injection](/en/guide/dependency-injection): `@Injectable`, `@Bean`, `inject`, attribute injection
- [Shared Dependencies](/en/guide/common-dependency): `use_dep` and layer isolation
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split by business and assemble with `mount`
- [MCP Tools](/en/guide/mcp): expose selected Controller endpoints as MCP tools
- [Tortoise Helpers](/en/guide/tortoise): declarative raw SQL
- [All API](/en/api/): exports and parameter reference
