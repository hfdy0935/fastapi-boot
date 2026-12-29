# Patch

Decorator that registers a `PATCH` route.

## Signature

```python
Patch(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').patch('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None
    age: int | None = None


@Controller('/users')
class UserController:
    @Patch('/{user_id}')
    async def patch_user(self, user_id: int, body: UserPatch):
        return {'id': user_id, **body.model_dump(exclude_unset=True)}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot.core import Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None


@Patch('/users/{user_id}')
async def patch_user(user_id: int, body: UserPatch):
    return {'id': user_id, 'name': body.name}


app = provide_app(controllers=[patch_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').patch('/{user_id}')
async def patch_user(user_id: int):
    return {'id': user_id}


app = provide_app(controllers=[patch_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
