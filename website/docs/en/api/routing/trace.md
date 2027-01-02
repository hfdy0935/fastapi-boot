# Trace

Decorator that registers a `TRACE` route.

## Signature

```python
Trace(path: str = '', **kwargs)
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
from fastapi_boot import Controller, Trace, provide_app


@Controller('/debug')
class DebugController:
    @Trace('/trace')
    async def trace_endpoint(self):
        return {'method': 'TRACE'}


app, _ = provide_app(controllers=[DebugController])
```

### Standalone top-level function

```python
from fastapi_boot import Trace, provide_app


@Trace('/debug/trace')
async def trace_endpoint():
    return {'method': 'TRACE'}


app, _ = provide_app(controllers=[trace_endpoint])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot import Controller, provide_app


@Controller('/debug').trace('/trace')
async def trace_debug():
    return 'trace'


app, _ = provide_app(controllers=[trace_debug])
```

The final path is `/debug/trace`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Some HTTP clients and proxies disallow `TRACE`; actual availability depends on the deployment chain.
