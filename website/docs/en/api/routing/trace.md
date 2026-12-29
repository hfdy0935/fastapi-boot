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

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/debug').trace('/trace')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Trace, provide_app


@Controller('/debug')
class DebugController:
    @Trace('/trace')
    async def trace_endpoint(self):
        return {'method': 'TRACE'}


app = provide_app(controllers=[DebugController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Trace, provide_app


@Trace('/debug/trace')
async def trace_endpoint():
    return {'method': 'TRACE'}


app = provide_app(controllers=[trace_endpoint])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/debug').trace('/trace')
async def trace_debug():
    return 'trace'


app = provide_app(controllers=[trace_debug])
```

The final path is `/debug/trace`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Some HTTP clients and proxies disallow `TRACE`; actual availability depends on the deployment chain.
