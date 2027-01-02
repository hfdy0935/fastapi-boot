<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

English | [简体中文](https://github.com/hfdy0935/fastapi-boot/blob/main/fastapi_boot/README.zh-CN.md)

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.56-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;A simple yet powerful toolkit for FastAPI, supporting CBV, dependency injection, declarative shared route dependencies, lifespan and more — built for **productivity**.

> cbv: class based view

**Features**

- 📦 **Ready out of the box, FastAPI-friendly**: compatible with FastAPI, with CLI scaffolding and incremental migration.
- 🐎 **CBV, FBV, IOC, DI and AOP**: freely nest class and function views; declare dependencies once as class attributes, no repeated dependency declarations.
- 🧰 **A rich toolbox**: routing, dependencies, middleware, lifecycle, SQL, MCP and sub-applications.
- 🎯 **Zero learning curve**: stays close to plain FastAPI, so existing capabilities keep working.

## Quick Start

### Requirements

- Python 3.11+
- FastAPI ≥ 0.169 (with Pydantic v2 and Uvicorn)

### Installation

```bash
pip install fastapi-boot
# or with uv
uv add fastapi-boot

# Optional: MCP tool support (FastMCP)
pip install "fastapi-boot[mcp]"
# Optional: Tortoise database helpers
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # all
```

### CLI Scaffolding

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

Generated project structure:

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

Run `python main.py` to start the server.

### Main Features Example

fastapi-boot works alongside native FastAPI routes:

```py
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
# It returns (app, mcp); mcp is the FastMCP instance (or None when the app has no MCP tools)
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

| Pair | FastAPI Boot | FastAPI |
| --- | --- | --- |
| Top-level function: `@Get` ↔ `@app.get` | `GET /boot/hello` | `GET /native/hello` |
| Route group: `@Controller` ↔ `APIRouter` | `GET /boot/ping` | `GET /native/ping` |

Swagger UI groups them by `tags`:

<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/swagger-mixed.png" width="720" alt="Swagger UI grouping FastAPI and FastAPI Boot endpoints by tags">
</p>

### Comparison with Plain FastAPI

- **Route organization**: fastapi-boot groups endpoints in a `@Controller` class with `@Get`/`@Post` methods, or decorates functions directly with top-level `@Get`/`@Post`; plain FastAPI uses `@app.get` or an `APIRouter` with standalone functions.
- **Dependency injection**: fastapi-boot registers the Service with `@Injectable` and declares dependencies as class attributes shared by all endpoints; plain FastAPI calls a plain function directly (as projects grow, you manage instances yourself or declare `Depends` on each endpoint).
- **App assembly**: fastapi-boot registers controllers via `provide_app(controllers=[...])`; plain FastAPI creates `FastAPI()` and calls `include_router` manually.
- **MCP tool**: fastapi-boot just stacks `@MCPTool.endpoint()` or `@MCPTool.route()` on the route; plain FastAPI has to create the MCP server with `app.mcp()` first, then stack the `mcp.tool()` decorator on the route.

### Tortoise Helpers

```py
from fastapi_boot import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## Documentation

- Online docs: [English](https://hfdy0935.github.io/fastapi-boot/en/) · [中文](https://hfdy0935.github.io/fastapi-boot/)
- Examples: [API showcase](https://hfdy0935.github.io/fastapi-boot/en/examples/) · [Ordering system](https://hfdy0935.github.io/fastapi-boot/en/examples/order-system)
- All API: [English](https://hfdy0935.github.io/fastapi-boot/en/api/) · [中文](https://hfdy0935.github.io/fastapi-boot/api/)
- Release notes: [Release Notes](https://hfdy0935.github.io/fastapi-boot/en/release-notes/)
- Feedback: [GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI: [fastapi-boot](https://pypi.org/project/fastapi-boot/)

## Contributing

Issues and PRs are welcome. For local development:

```bash
uv sync                    # install dependencies
cd tests && uv run pytest  # run tests
cd website && npm run dev  # preview docs locally
```

If you find this project useful, please consider giving it a [Star](https://github.com/hfdy0935/fastapi-boot).

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
