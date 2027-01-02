# Head

Decorator that registers a `HEAD` route.

## Signature

```python
Head(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; routes are registered when passed to `provide_app(controllers=[...])`.

## Example

### Controller endpoint

```python
from fastapi_boot import Controller, Head, provide_app


@Controller('/users')
class UserController:
    @Head('/{user_id}')
    async def head_user(self, user_id: int):
        # HEAD responses send headers only, no body
        return None


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot import Head, provide_app


@Head('/users/{user_id}')
async def head_user(user_id: int):
    return None


app, _ = provide_app(controllers=[head_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').head('/{user_id}')
async def head_user(user_id: int):
    return None


app, _ = provide_app(controllers=[head_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
