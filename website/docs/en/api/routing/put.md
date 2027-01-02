# Put

Decorator that registers a `PUT` route.

## Signature

```python
Put(path: str = '', **kwargs)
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
from fastapi_boot import Controller, Put, provide_app


class UserUpdate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Put('/{user_id}')
    async def update_user(self, user_id: int, body: UserUpdate):
        return {'id': user_id, **body.model_dump()}


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot import Put, provide_app


class UserUpdate(BaseModel):
    name: str


@Put('/users/{user_id}')
async def update_user(user_id: int, body: UserUpdate):
    return {'id': user_id, 'name': body.name}


app, _ = provide_app(controllers=[update_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').put('/{user_id}')
async def update_user(user_id: int):
    return {'id': user_id}


app, _ = provide_app(controllers=[update_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
