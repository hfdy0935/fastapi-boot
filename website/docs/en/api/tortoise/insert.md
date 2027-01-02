# Insert

Subclass of `Sql` for INSERT statements; always returns the affected row count.

## Signature

```python
Insert(sql: str, connection_name: str = 'default')
Insert.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Insert

rows = await (
    Insert('insert into {table} (name, age) values ({name}, {age})')
    .fill(table='user')
    .execute(name='foo', age=20)
)
```

### 2. Top-level function decorator

```python
@Insert('insert into {table} (name, age) values ({name}, {age})').fill(table='user')
async def insert_user(name: str, age: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot import Injectable

@Injectable
class UserDao:
    # {dto.name} references the attribute of the dto argument
    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(table='user')
    async def create(self, dto: UserDTO) -> int:
        ...
```

## Notes

- Business values go through parameter-bound `execute(**kwds)`; use `.fill` only for structural placeholders such as table names, and call `.fill()` before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
- Exception behavior matches [Sql](./sql).
