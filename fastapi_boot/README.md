<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

English | [简体中文](https://github.com/hfdy0935/fastapi-boot/blob/main/fastapi_boot/README.zh-CN.md)

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.54-blue)](https://pypi.org/project/fastapi-boot/)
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

```py
import uvicorn
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    MCPTool,
    Post,
    provide_app,
)


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return {'id': user_id, 'name': 'fastapi-boot'}


@Controller('/user')
class UserController:
    service: UserService

    @MCPTool(description='Get user info')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


app = provide_app(controllers=[UserController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

### Comparison with Plain FastAPI

The same endpoints implemented with plain FastAPI:

```py
import uvicorn
from fastapi import APIRouter, FastAPI


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


app = FastAPI()
mcp = app.mcp()

user_router = APIRouter(prefix='/user')


@mcp.tool(description='Get user info')
@user_router.get('/{user_id}')
async def get_user(user_id: int):
    return get_user_data(user_id)


@user_router.post('/me')
async def me():
    return {'current_user': get_user_data(0)}


app.include_router(user_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

- **Route organization**: fastapi-boot groups endpoints in a `@Controller` class with `@Get`/`@Post` methods; plain FastAPI mounts standalone functions on an `APIRouter`.
- **Dependency injection**: fastapi-boot registers the Service with `@Injectable` and declares `service: UserService` once on the class, shared by all endpoints; plain FastAPI calls a plain function directly (as projects grow, you manage instances yourself or declare `Depends` on each endpoint).
- **App assembly**: fastapi-boot registers controllers via `provide_app(controllers=[...])`; plain FastAPI creates `FastAPI()` and calls `include_router` manually.
- **MCP tool**: fastapi-boot just stacks `@MCPTool()` on the route; plain FastAPI has to create the MCP server with `app.mcp()` first, then stack the `mcp.tool()` decorator on the route.

### Tortoise Helpers

```py
from fastapi_boot.core import Injectable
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
- Examples: [Feature examples](https://hfdy0935.github.io/fastapi-boot/en/examples/) · [Project structure (ordering system)](https://hfdy0935.github.io/fastapi-boot/en/examples/project-structure)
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
