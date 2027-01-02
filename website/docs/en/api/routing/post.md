# Post

Decorator that registers a `POST` route.

## Signature

```python
Post(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; routes are registered when passed to `provide_app(controllers=[...])`.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot import Controller, Post, provide_app


class UserCreate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Post(status_code=201)  # Empty path: POST /users
    async def create_user(self, body: UserCreate):
        return {'id': 1, **body.model_dump()}


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot import Post, provide_app


class UserCreate(BaseModel):
    name: str


@Post('/users', status_code=201)
async def create_user(body: UserCreate):
    return {'name': body.name}


app, _ = provide_app(controllers=[create_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').post('', status_code=201)
async def create_user():
    return {'id': 1}


app, _ = provide_app(controllers=[create_user])
```

The final path is `/users`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Bodies are parsed as JSON by default; `Content-Type` enforcement is controlled by `strict_content_type`.
