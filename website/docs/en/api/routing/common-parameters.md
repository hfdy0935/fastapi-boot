# Common Parameters for Route Decorators

The parameters of `Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` match FastAPI route parameters; unknown ones are passed through to `APIRoute`. This is the canonical parameter table for all of them; each HTTP method page only documents method-specific differences.

## Parameters

| Parameter                                         | Type                                       | Default                      | Description                                                |
| ------------------------------------------------- | ------------------------------------------ | ---------------------------- | ---------------------------------------------------------- |
| `path`                                            | `str`                                      | `''`                         | Route path, Starlette syntax such as `/{item_id}`           |
| `methods`                                         | `list[str]`                                | `['GET']`                    | Only `Req` can set it explicitly; HTTP verb decorators fix it |
| `response_model`                                  | `type \| None`                             | `None`                       | Response model for output filtering and OpenAPI docs       |
| `status_code`                                     | `int \| None`                              | `None`                       | Response status code                                       |
| `tags`                                            | `list[str \| Enum] \| None`                | `[]`                         | OpenAPI tags                                              |
| `dependencies`                                    | `Sequence[Depends] \| None`                | `None`                       | Route-level native FastAPI dependencies                    |
| `summary`                                         | `str \| None`                              | `None`                       | Short summary                                              |
| `description`                                     | `str \| None`                              | `None`                       | Detailed description                                       |
| `response_description`                            | `str`                                      | `'Successful Response'`       | Response description                                       |
| `responses`                                       | `dict[int \| str, dict] \| None`          | `None`                       | Additional response declarations                           |
| `deprecated`                                      | `bool \| None`                             | `None`                       | Mark deprecated                                            |
| `operation_id`                                    | `str \| None`                              | `None`                       | OpenAPI operationId                                        |
| `response_model_include` / `exclude`              | `IncEx \| None`                            | `None`                       | Response field include/exclude                             |
| `response_model_by_alias`                         | `bool`                                     | `True`                       | Serialize by alias                                         |
| `response_model_exclude_unset`                    | `bool`                                     | `False`                      | Exclude fields not explicitly set                          |
| `response_model_exclude_defaults`                 | `bool`                                     | `False`                      | Exclude fields equal to defaults                           |
| `response_model_exclude_none`                     | `bool`                                     | `False`                      | Exclude `None` fields                                      |
| `include_in_schema`                               | `bool`                                     | `True`                       | Visible in API docs                                        |
| `response_class`                                  | `type[Response]`                           | `Default(JSONResponse)`     | Default response class                                     |
| `name`                                            | `str \| None`                              | `None`                       | Route name used by `url_path_for`                          |
| `callbacks`                                       | `list[BaseRoute] \| None`                 | `None`                       | OpenAPI callback routes                                    |
| `openapi_extra`                                   | `dict[str, Any] \| None`                   | `None`                       | Extra OpenAPI fields                                       |
| `generate_unique_id_function`                     | `Callable[[APIRoute], str]`               | `Default(generate_unique_id)`| operationId generator                                      |
| `strict_content_type`                             | `bool`                                     | `Default(True)`              | Strictly reject JSON parsing without `Content-Type`, default `True`; inherits when unset |
| `max_body_size`                                   | `int \| None`                              | `None`                       | Body cap in bytes; `None` = unlimited/inherit, `0` = empty only, excess → **413** |
| `form_limits`                                     | `Any`                                      | `None`                       | Form limits dict: `max_fields` / `max_files` / `max_part_size`, excess → **400** |

Instance methods on a `Controller` (`.get(...)`, `.api_route(...)`) additionally accept `route_class_override` for a custom `APIRoute`.

## Route order and matching

- Within a layer, routes are registered in **declaration order**, and FastAPI matches in registration order. Put static paths before dynamic ones so `/{name}` does not swallow `/all`:

```python
@Controller('/user')
class UserController:
    @Get('/all')          # registered first: /user/all
    def get_all(self):
        return []

    @Get('/{name}')       # registered second: /user/{name}
    def get_by_name(self, name: str):
        return name
```

- Different Controllers / `@Prefix` blocks are all included into the same app; order depends on the `controllers=[...]` list of `provide_app`. When overlap is possible, place the more specific view earlier.
- Avoid duplicate `url + method` declarations across views; the first registered route wins, and layer middleware stacks on all duplicate routes.

## Return value

The decorator returns the **original function** without changing its signature; it only records the route configuration on the function. Class views and module-level functions are mounted by `provide_app(...)`; a chained call first registers on the `Controller` instance at decoration time, and `provide_app` then includes it into the app.

## Implementation principle

- Decorators only record route configuration on the function and return the original function; the signature is unchanged.
- Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])` to be mounted.
- A chained call (e.g. `@Controller('/api').get('/ping')`) first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app.
- Unknown keyword arguments are passed through to `APIRoute`.

## Example

```python
@Get('/users', response_model=list[UserVO], tags=['users'], summary='List users')
async def list_users():
    ...
```

Body-limit parameters can be set on a method decorator (per route) or on `Controller(...)` (whole group):

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

## Caveats

- Path parameters use Starlette syntax such as `/{item_id}`; dynamic segments have a known middleware-matching limitation — see [matching rules](/en/guide/middleware#matching-rules).
- An unset route-level body-limit parameter inherits the Controller/app configuration; an explicit route-level value overrides it.
