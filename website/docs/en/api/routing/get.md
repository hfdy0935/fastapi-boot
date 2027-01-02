# Get

Decorator that registers a `GET` route.

## Signature

```python
Get(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters) (`response_model`, `tags`, `dependencies`, `status_code`, `max_body_size`, etc.), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function** without changing its signature; routes are registered when passed to `provide_app(controllers=[...])`.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot import Controller, Get, provide_app


class UserVO(BaseModel):
    id: int
    name: str


@Controller('/users')
class UserController:
    @Get('/{user_id}', response_model=UserVO, tags=['users'])
    async def get_user(self, user_id: int):
        return UserVO(id=user_id, name='Alice')


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot import Get, provide_app


@Get('/ping')
async def ping():
    return {'msg': 'pong'}


app, _ = provide_app(controllers=[ping])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/api').get('/ping')
async def ping():
    return {'msg': 'pong'}


app, _ = provide_app(controllers=[ping])
```

The final path is `/api/ping`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Use [Req](./req) when one function must handle multiple HTTP methods.
