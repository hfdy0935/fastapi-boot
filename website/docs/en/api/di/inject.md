# inject

Retrieves a registered bean from the global container.

## Signature

```python
inject(tp: type[T], name: str | None = None) -> T
```

## Parameters

| Parameter | Type             | Default | Description                                                                              |
| --------- | ---------------- | ------- | ---------------------------------------------------------------------------------------- |
| `tp`      | `type[T]`        | —       | Target type, matching the type used at `Injectable` / `Bean` registration                |
| `name`    | `str \| None`    | `None`  | Named bean name; matches beans registered via `Annotated[T, name]`                       |

## Return value

The singleton instance of that type (or type + name), typed as `T`. Raises `InjectFailException` when missing.

## Usage

### By type

```python
from fastapi_boot import inject

service = inject(UserService)
```

### By type + name

```python
admin = inject(User, 'admin')
```

### In plain functions, scripts and tests

`inject` does not depend on request context and can be called directly in plain functions, scripts and tests:

```python
from fastapi_boot import inject


def build_report():
    service = inject(UserService)
    return service.list_users()
```

An unregistered type or name raises `InjectFailException`.

## Notes

- The container is process-wide and shared across sub-apps; named lookup matches `Annotated[T, name]` or the registered name.
- An unregistered type or name raises `InjectFailException`.
