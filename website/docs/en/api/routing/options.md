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

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').options('')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Options, provide_app


@Controller('/users')
class UserController:
    @Options()
    async def options_users(self):
        return {'allow': 'GET, POST'}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Options, provide_app


@Options('/users')
async def options_users():
    return {'allow': 'GET, POST'}


app = provide_app(controllers=[options_users])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').options('')
async def options_users():
    return {}


app = provide_app(controllers=[options_users])
```

The final path is `/users`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- CORS preflight requests are normally handled automatically by the CORS middleware; an explicit OPTIONS route is usually unnecessary.
