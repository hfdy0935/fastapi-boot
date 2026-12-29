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

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').delete('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Delete, provide_app


@Controller('/users')
class UserController:
    @Delete('/{user_id}', status_code=204)
    async def delete_user(self, user_id: int):
        return None


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Delete, provide_app


@Delete('/users/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').delete('/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
