# Req

Generic HTTP route decorator; specify one or more HTTP methods with `methods`.

## Signature

```python
Req(
    path: str = '',
    methods: list[str] = ['GET'],
    **kwargs,
)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

| Parameter | Type      | Default  | Description                                       |
| --------- | --------- | -------- | ------------------------------------------------- |
| `path`    | `str`     | `''`     | Route path                                       |
| `methods` | `list[str]` | `['GET']` | Allowed HTTP methods; multiple accepted          |
| Others    | —         | —        | See [Common Parameters](./common-parameters)     |

## Return value

The decorator returns the **original function**. With multiple `methods`, one same-path route is registered per method; the configuration is mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. With multiple `methods`, one same-path route is registered per method; see [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Req, provide_app


@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    async def handle(self, item_id: int):
        return {'id': item_id}


app = provide_app(controllers=[ItemController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Req, provide_app


@Req('/items/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

The final path is `/items/{item_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- `methods` defaults to `['GET']` when omitted.
- Unlike fixed-method decorators such as `Get`, `Req` does not limit the number of methods.
- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
