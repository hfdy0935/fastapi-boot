# Getting Started

FastAPI Boot is a declarative assembly layer for FastAPI: describe routes, dependencies, middleware and MCP tools with decorators, then let `provide_app` mount everything. You still get a standard `FastAPI` instance.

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

## Minimal example

Create `main.py` and mix fastapi-boot with native FastAPI routes:

```python
import uvicorn
from fastapi import APIRouter
from fastapi_boot import Controller, Get, provide_app


# Top-level @Get, corresponding to native @app.get
@Get('/boot/hello', tags=['FastAPI Boot'])
def boot_hello():
    return {'from': 'fastapi-boot'}


# fastapi-boot Controller, corresponding to native APIRouter
@Controller('/boot', tags=['FastAPI Boot'])
class BootController:
    @Get('/ping')
    def ping(self):
        return {'from': 'fastapi-boot'}


# Use provide_app to create the FastAPI instance and mount fastapi-boot views
app, _ = provide_app(controllers=[boot_hello, BootController])


# Native @app.get, corresponding to top-level @Get
@app.get('/native/hello', tags=['FastAPI'])
def native_hello():
    return {'from': 'fastapi'}


# Native APIRouter, corresponding to @Controller
router = APIRouter(prefix='/native', tags=['FastAPI'])


@router.get('/ping')
def router_ping():
    return {'from': 'fastapi'}


app.include_router(router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

Both groups have matching methods and suffixes; only the prefixes differ, and the `from` field in the JSON response identifies the framework:

| Pair                                     | FastAPI Boot      | FastAPI             |
| ---------------------------------------- | ----------------- | ------------------- |
| Top-level function: `@Get` ↔ `@app.get`  | `GET /boot/hello` | `GET /native/hello` |
| Route group: `@Controller` ↔ `APIRouter` | `GET /boot/ping`  | `GET /native/ping`  |

Swagger UI groups them by `tags`:

![Swagger UI grouping FastAPI and FastAPI Boot endpoints by tags](/swagger-quickstart.png)

Open `http://127.0.0.1:8000/docs` for the API docs.

- fastapi-boot views (`@Controller`, top-level `@Get`, etc.) must be passed to `provide_app(controllers=[...])` to be mounted; native FastAPI routes do not.
- To reuse an existing `FastAPI` instance, call `provide_app(app=app, controllers=[...])`; see [provide_app](/en/api/application/provide-app).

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
