# Sql

Runs raw SQL; supports three styles — direct call, top-level function decorator, and DAO method decorator. Requires the Tortoise optional extra and initialized Tortoise connections.

## Signature

```python
Sql(sql: str, connection_name: str = 'default')
```

## Parameters

| Parameter         | Type  | Default      | Description                                                                                    |
| ----------------- | ----- | ------------ | ---------------------------------------------------------------------------------------------- |
| `sql`             | `str` | —            | Raw SQL with `{expression}` placeholders evaluated against function parameters (including `self`); supports `{dto.id}`, `{arr[0]}`, `{age + 1}`, etc. |
| `connection_name` | `str` | `'default'`  | Tortoise connection name                                                                       |

Instance methods:

| Method            | Description                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `fill(**kwds)`    | Direct string replacement for structural identifiers only; returns self for chaining                 |
| `execute(**kwds)` | Direct execution; business values are parameter-bound; returns `tuple[int, list[dict]]`             |
| `__call__(func)`  | Decorates a function/method; placeholders resolve from arguments (`{dto.id}` supported)              |

## Return value

- `await execute(...)` or a decorated function: always `tuple[int, list[dict]]` — **affected row count** and **result rows** (SQLite rows are converted to `dict`).
- `fill(...)`: returns `self` for chaining.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`; `fill` is only for structural placeholders such as table names.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Sql

rows, result = await (
    Sql('select * from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. Top-level function decorator

```python
@Sql('select * from {table} where id={id}').fill(table='user')
async def get_user_by_id(id: int):
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Sql('select * from {table} where name={name}').fill(table='user')
    async def get_by_name(self, name: str):
        ...
```

> **When SQL is resolved**: placeholders and the database dialect (`?` for SQLite, `%s` for MySQL, `$1` for PostgreSQL) are resolved on the first call, so `Sql` / `Select` / `Insert` / `Update` / `Delete` can all be decorated at module top level. See [Installation and setup](/en/guide/tortoise#installation-and-setup) for Tortoise initialization.

## Parameter binding and security

`{...}` has two filling mechanisms:

| Form | Parameterized | Best for |
| --- | --- | --- |
| `.fill(**kwargs)` | No — direct string replacement | Table/column names, `ORDER BY` columns, other structural parts |
| Function args / `execute(**kwds)` | Yes — driver binding | User input, dynamic conditions |

> **Use `fill` only for confirmed SQL structure; any business value from user/request input must go through function arguments or `execute` parameter binding.** `fill` does no escaping:

```python
# ❌ name is user-controlled, string replacement (fill does no escaping)
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ Direct call: name is parameter-bound via execute
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ Function/method decorator: {name} comes from the function argument, also parameter-bound
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO method decorators work the same way: `{name}` comes from the method argument (e.g. `async def get_by_name(self, name: str)`); never switch to `fill(name=...)`.

Call `.fill()` before the first decoration/execution; later changes to `{...}` no longer take effect.

## How it works

- The `Sql` constructor stores the `strip()`ped SQL and matches `{...}` placeholders with a regex; placeholders are converted to database dialect placeholders only on the **first call** (decorator wrapper or `execute`) — `?` for SQLite, `%s` for MySQL/PG, and `$1`, `$2`… for PostgreSQL — then the formatted SQL is reused without re-parsing.
- `fill` replaces structural placeholders with plain `str.replace`; business values are collected from function arguments or `execute(**kwds)`, placeholder expressions (e.g. `dto.id`, `self.name`, `age + 1`, `ids[0]`) are evaluated with function/method parameters (including `self`) as the namespace via `eval` (any valid Python expression, but no module-level globals), and the results are passed as the parameter list to Tortoise's connection `execute_query`, so the driver performs parameter binding.
- `execute(**kwds)` reuses the same execution path as the decorator via a temporary function signature, so direct calls and decorator usage behave identically.
- Return values come from Tortoise `execute_query`'s `(affected rows, result rows)`; under SQLite each result row is converted to `dict`.
- Exception behavior: Tortoise raises when connections are not initialized or `connection_name` does not exist; missing placeholder arguments or failed expression evaluation raise at call time; database errors propagate unchanged.

## Notes

- `{...}` placeholders are converted to the database dialect automatically (`?` for SQLite, `%s` for MySQL/PG, `$1`… for PostgreSQL); values are parameter-bound at execution, preventing injection.
- `.fill` is unescaped direct replacement and **must never be used for user input** — only for structural identifiers such as table/column names.
- For `Select` return mapping see [Select](/en/api/tortoise/select); `Insert` / `Update` / `Delete` always return the affected row count, see [Insert](/en/api/tortoise/insert).
