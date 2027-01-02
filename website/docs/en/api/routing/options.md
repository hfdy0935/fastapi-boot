# Options

Decorator that registers an `OPTIONS` route.

## Signature

```python
Options(path: str = '', **kwargs)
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
from fastapi_boot import Controller, Options, provide_app


@Controller('/users')
class UserController:
    @Options()
    async def options_users(self):
        return {'allow': 'GET, POST'}


app, _ = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot import Options, provide_app


@Options('/users')
async def options_users():
    return {'allow': 'GET, POST'}


app, _ = provide_app(controllers=[options_users])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').options('')
async def options_users():
    return {}


app, _ = provide_app(controllers=[options_users])
```

The final path is `/users`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- CORS preflight requests are normally handled automatically by the CORS middleware; an explicit OPTIONS route is usually unnecessary.
