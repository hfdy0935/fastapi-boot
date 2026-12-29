# Controller

Declares a group of routes. It extends `fastapi.APIRouter` and can decorate a class (multi-endpoint views) or a single top-level function via chained `.get(...)`.

## Signature

```python
Controller(
    prefix: str = '',
    *,
    tags=None,
    dependencies=None,
    default_response_class=Default(JSONResponse),
    responses=None,
    callbacks=None,
    routes=None,
    redirect_slashes=True,
    default=None,
    dependency_overrides_provider=None,
    route_class=APIRoute,
    on_startup=None,
    on_shutdown=None,
    lifespan=None,
    deprecated=None,
    include_in_schema=True,
    generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True,
    max_body_size=None,
    form_limits=None,
)
```

Beyond the parameters below, all other `APIRouter` parameters are passed through unchanged.

## Parameters

| Parameter                  | Type                                     | Default                         | Description                                                                                |
| -------------------------- | ---------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| `prefix`                   | `str`                                    | `''`                            | Path prefix; must not end with `/` (Starlette rejects it) — see [path assembly rules](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases) |
| `tags`                     | `list[str \| Enum] \| None`             | `None`                          | OpenAPI tags for the group                                                                 |
| `dependencies`             | `Sequence[Depends] \| None`              | `None`                          | Native FastAPI dependencies for the group                                                  |
| `default_response_class`   | `type[Response]`                         | `Default(JSONResponse)`         | Default response class                                                                     |
| `responses`                | `dict[int \| str, dict] \| None`        | `None`                          | Additional response declarations                                                           |
| `deprecated`               | `bool \| None`                           | `None`                          | Mark the group deprecated                                                                  |
| `include_in_schema`        | `bool`                                   | `True`                          | Visible in API docs                                                                        |
| `redirect_slashes`         | `bool`                                   | `True`                          | Auto slash redirect                                                                        |
| `strict_content_type`      | `bool \| DefaultPlaceholder`             | `Default(True)`                 | Strict Content-Type validation; `Default` inherits                                         |
| `max_body_size`            | `int \| None`                            | `None`                          | Body cap in bytes; `None` inherits/unlimited                                               |
| `form_limits`              | `Any`                                    | `None`                          | Form limits dict: `max_fields` / `max_files` / `max_part_size`                             |

Instance methods (`.get`, `.post`, `.api_route`, etc.) accept the same parameters as FastAPI route decorators, plus `route_class_override`.

## Return value

- When decorating a class: the **original class**; its methods and `@Prefix` blocks are recursively parsed, an instance is created and mounting tasks are registered.
- In chained use: a function decorator; after decoration it returns the **original function**.

In both cases the class or function must be passed to `provide_app(controllers=[...])` to mount on the app.

## Example

```python
from fastapi_boot.core import Controller, Get

# Decorate a class (multiple endpoints)
@Controller('/user', tags=['users'])
class UserController:
    service: UserService    # attribute injection

    @Get('/all')
    async def get_all(self):
        ...

# Decorate a single function (chained FBV)
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

## Implementation principle

When decorating a class, `@Controller` immediately walks its members: route methods are recorded as mount tasks, nested `@Prefix` classes are processed recursively, and attribute injection, `use_dep` and middleware declarations are registered on the instance; actual route registration is deferred until `provide_app(controllers=[...])`. The chained form `@Controller('/api').get(...)` registers the function on the Controller instance at decoration time, and `provide_app` mounts it together.

## Notes

- Decorating a class recursively scans its methods and `@Prefix` blocks, creates an instance and mounts the routes; `provide_app` then adds them to the app.
- A `prefix` ending in `/` is rejected by FastAPI.
- Class views support `use_dep`, `use_http_middleware` and attribute injection; chained FBVs are plain functions without class-level capabilities.
