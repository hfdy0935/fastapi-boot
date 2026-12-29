# Update

Subclass of `Insert` for UPDATE statements; always returns the affected row count.

## Signature

```python
Update(sql: str, connection_name: str = 'default')
Update.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Update

rows = await (
    Update('update {table} set age={age} where id={id}')
    .fill(table='user')
    .execute(age=21, id=1)
)
```

### 2. Top-level function decorator

```python
@Update('update {table} set age={age} where id={id}').fill(table='user')
async def update_age(id: int, age: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Update('update {table} set age={dto.age} where name={dto.name}').fill(table='user')
    async def update_by_dto(self, dto: UserDTO) -> int:
        ...
```

## How it works

- `Update` subclasses `Insert` and inherits its execution flow: reuses `Sql` parsing and parameter binding, and always takes the first item of the result tuple as the affected row count.
- Exception behavior matches [Sql](./sql#how-it-works).

## Notes

- Usage matches [Insert](./insert); business values are parameter-bound and `.fill` is only for structural placeholders, and `.fill()` must be called before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
