# Prefix

Class decorator that divides a `Controller` into isolation blocks, nestable at any depth.

## Signature

```python
Prefix(prefix: str = '')
```

## Parameters

| Parameter | Type  | Default | Description                                                                                  |
| --------- | ----- | ------- | -------------------------------------------------------------------------------------------- |
| `prefix`  | `str` | `''`    | Common path prefix for the block; empty string only isolates configuration without adding a path |

## Return value

A class decorator returning the **original class**; the prefix is recorded so `Controller` can concatenate paths and separate configuration layers during parsing.

## Example

### Basic nesting

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

The final path is `/admin/v1/ping`.

### Layer-isolated configuration

Every block decorated by `@Prefix` is an **independent class**: `use_dep`, middleware and attribute injection collect only the members declared on that layer. Inner and outer layers do not affect each other and configuration is not inherited across layers; inner layers cannot read outer Controller attributes and must redeclare what they need.

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep, Injectable


@Injectable
class GreetingService:
    def greet(self, name: str) -> str:
        return f'hello {name}'


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)
    svc: GreetingService        # attribute injection: annotation only, no value

    @Get('/bar1')
    def fn1(self):
        return {'p': self.p, 'greet': self.svc.greet('outer')}

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # independently declared inside the inner layer
        svc: GreetingService   # must be redeclared here, otherwise unavailable

        @Get('/bar2')
        def fn2(self):
            return {'p': self.p, 'greet': self.svc.greet('inner')}
```

## Path assembly rules and verified edge cases

The matrix below was verified against **FastAPI 0.169.1** with the current implementation using `TestClient` (real requests).

| Controller prefix      | Prefix | endpoint | Verified final path              | Result |
| ---------------------- | ------ | -------- | -------------------------------- | ------ |
| `/foo`                 | none   | `/all`   | `/foo/all`                       | OK     |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`                | OK     |
| `/foo`                 | `''` (isolation only) | `/ping` | `/foo/ping`             | OK     |
| `/user`                | none   | `''`     | `/user` (`/user/` also reachable) | OK     |
| `/api/v1`             | none   | `/ping`  | `/api/v1/ping`                   | OK     |
| `/a/b`                 | `/c`   | `/ping`  | `/a/b/c/ping`                    | OK     |
| `''` (empty)           | `/v1`  | `/ping`  | `/v1/ping`                       | OK     |
| `''` (empty)           | none   | `/ping`  | `/ping`                          | OK     |
| `/foo`                 | `/admin/v1` | `/ping` | `/foo/admin/v1/ping` | OK |
| `''` (empty)           | none   | `''`     | —                                | rejected by FastAPI: prefix and path cannot both be empty |
| ends with `/`          | —      | —        | error when constructing Controller | rejected by Starlette |

**Deep hierarchies**: use nested `@Prefix('/v1')` blocks when each layer needs its own dependencies or middleware; a no-arg `@Prefix()` only provides configuration isolation without adding a path segment.

## Notes

- Paths concatenate directly: the final path is `/admin/v1/ping`.
- `use_dep`, middleware and attribute injection are scoped to the layer where declared; inner layers cannot access outer Controller attributes and must redeclare them (see [Layer-isolated configuration](#layer-isolated-configuration)).
- A no-arg `@Prefix()` only isolates dependencies/middleware/injection without adding a path.
- A Controller `prefix` ending in `/` makes Controller construction fail (rejected by Starlette).
- An empty Controller prefix (`''`) combined with an empty endpoint path (`''`) is rejected by FastAPI: prefix and path cannot both be empty.
- Duplicate `url + method` declarations keep the first registered route active, and layer middleware stacks on all duplicate routes; avoid them.
