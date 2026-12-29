# Delete

Subclass of `Insert` for DELETE statements; always returns the affected row count. It is exported from `fastapi_boot.tortoise_utils` as `Delete`.

## Signature

```python
Delete(sql: str, connection_name: str = 'default')
Delete.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. Top-level function decorator

```python
@Delete('delete from {table} where id={id}').fill(table='user')
async def delete_user(id: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Delete('delete from {table} where name={name}').fill(table='user')
    async def delete_by_name(self, name: str) -> int:
        ...
```

## How it works

- `Delete` subclasses `Insert` and inherits its execution flow: reuses `Sql` parsing and parameter binding, and always takes the first item of the result tuple as the affected row count.
- Exception behavior matches [Sql](./sql#how-it-works).

## Notes

- Usage matches [Insert](./insert); business values are parameter-bound and `.fill` is only for structural placeholders, and `.fill()` must be called before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
- This is a different class from `fastapi_boot.core.Delete` (the HTTP DELETE route decorator); distinguish them by import path. If both are needed in one module, alias one locally, e.g. `from fastapi_boot.tortoise_utils import Delete as SqlDelete`.
