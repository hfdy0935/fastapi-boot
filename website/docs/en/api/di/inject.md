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
from fastapi_boot.core import inject

service = inject(UserService)
```

### By type + name

```python
admin = inject(User, 'admin')
```

### In plain functions, scripts and tests

`inject` does not depend on request context and can be called directly in plain functions, scripts and tests:

```python
from fastapi_boot.core import inject


def build_report():
    service = inject(UserService)
    return service.list_users()
```

An unregistered type or name raises `InjectFailException`.

## Implementation principle

The container is a process-wide `{key: instance}` registry: the key is the type for type-based registration, or `type + name` for named registration. `Injectable` / `Bean` write instances into the registry at import time; `inject` simply looks up the same key and returns the instance, raising `InjectFailException` immediately when missing without lazy creation or auto-wiring.

## Notes

- The container is process-wide and shared across sub-apps; named lookup matches `Annotated[T, name]` or the registered name.
- An unregistered type or name raises `InjectFailException`.
