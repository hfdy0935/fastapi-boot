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

The decorator returns the **original function** without changing its signature; the route configuration is recorded on the function and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/api').get('/ping')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, provide_app


class UserVO(BaseModel):
    id: int
    name: str


@Controller('/users')
class UserController:
    @Get('/{user_id}', response_model=UserVO, tags=['users'])
    async def get_user(self, user_id: int):
        return UserVO(id=user_id, name='Alice')


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

The final path is `/api/ping`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Use [Req](./req) when one function must handle multiple HTTP methods.
