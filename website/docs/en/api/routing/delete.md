# Delete

Decorator that registers a `DELETE` route.

## Signature

```python
Delete(path: str = '', **kwargs)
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
from fastapi_boot import Controller, Delete, provide_app


@Controller('/users')
class UserController:
    @Delete('/{user_id}', status_code=204)
    async def delete_user(self, user_id: int):
        return None


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot import Delete, provide_app


@Delete('/users/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app, _ = provide_app(controllers=[delete_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').delete('/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app, _ = provide_app(controllers=[delete_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
