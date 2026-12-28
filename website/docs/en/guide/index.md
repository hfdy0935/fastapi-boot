# Getting Started

## Requirements

- Python `>= 3.11`
- The package installs `fastapi`, `pydantic`, and `uvicorn` automatically

## Installation

```bash
pip install fastapi-boot
# or
uv add fastapi-boot
```

Install the optional dependencies for your database when you need the [Tortoise helpers](/en/guide/tortoise):

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # All
```

## Minimal Example

Create `main.py`:

```python
import uvicorn
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app


# FBV: function-based view attached directly to the app
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# FBV: attached to a Controller instance, sharing its prefix
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV: class-based view
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


# Every view must be registered here, otherwise it won't be mounted
app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

The resulting endpoints are: `GET /r1`, `GET /r2`, `GET /r3/1`, `POST /r3/2`.

Two things to keep in mind:

- Decorators only **collect** routes; the actual mounting happens in `provide_app`. Every view (top-level functions and `Controller` classes) must appear in `controllers`.
- `provide_app` returns a standard `FastAPI` instance, so you can keep calling `app.add_middleware(...)`, `app.mount(...)`, `app.add_exception_handler(...)`, or pass in an instance already configured with a `lifespan`. See [All API](/en/api/) for details.

Run it:

```bash
python main.py
# or
uvicorn main:app --reload
```

Visit `http://127.0.0.1:8000/docs` to explore the auto-generated API docs.

The same 4 endpoints would require creating a `FastAPI` app, two `APIRouter`s, and calling `include_router` for each in plain FastAPI; here you only declare views and hand them to `provide_app`.

## Scaffolding with the CLI

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| Argument   | Default       | Description                                                        |
| ---------- | ------------- | ------------------------------------------------------------------ |
| `--name`   | `demo`        | Controller name; also determines the file path `src/controller/<name>.py` |
| `--host`   | `127.0.0.1`   | Bind address written into `uvicorn.run`                           |
| `--port`   | `8000`        | Listening port                                                     |
| `--reload` | disabled      | Enable hot reload                                                  |

Generated structure:

```
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

Run `python main.py` from the project root. The command exits with an error if `main.py` or a Controller file with the same name already exists in the current directory.

## Next Steps

- [Routing & Views](/en/guide/routing): three declaration styles, parameter passthrough, `@Prefix` grouping and nesting, WebSocket
- [Dependency Injection](/en/guide/dependency-injection): `@Injectable`, `@Bean`, `inject`, and class-attribute injection
- [Common Dependencies](/en/guide/common-dependency): `use_dep` and per-layer isolation
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split by business domain and assemble with `mount`
- [Tortoise Helpers](/en/guide/tortoise): declarative raw SQL
- [All API](/en/api/): complete exports and parameter reference
