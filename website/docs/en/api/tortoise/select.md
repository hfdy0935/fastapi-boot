# Select

Subclass of `Sql`; maps result rows to the model given by the return annotation or `expect`.

## Signature

```python
Select(sql: str, connection_name: str = 'default')
Select.execute(expect: type | None = None, /, **kwds)
```

`expect` is positional-only.

## Parameters

| Parameter         | Type            | Default | Description                                                                 |
| ----------------- | --------------- | ------- | --------------------------------------------------------------------------- |
| `sql`             | `str`           | —       | Same as [Sql](./sql)                                                        |
| `connection_name` | `str`           | `'default'` | Tortoise connection name                                                |
| `expect`          | `type \| None`  | `None`  | Expected type for direct calls: `BaseModel`/`Model` or `list[...]`          |
| `**kwds`          | —               | —       | Values for `{...}` placeholders, parameter-bound                            |

## Return value

Determined by annotation or `expect`:

| Annotation / `expect`            | Return value                                      |
| -------------------------------- | ------------------------------------------------- |
| Omitted, `list`, `list[dict]`    | `list[dict]`                                      |
| `T` (`BaseModel` / `Model`)      | `T` or `None`; multiple rows take the first + warning |
| `list[T]`                        | `list[T]` (`[]` when empty)                       |

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Select

# expect must be positional; single row returns UserVO or None
user = await (
    Select('select * from {table} where id={id}')
    .fill(table='user')
    .execute(UserVO, id=1)
)
```

### 2. Top-level function decorator

```python
@Select('select * from {table} where age>{age}').fill(table='user')
async def query_users(age: int) -> list[UserVO]:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot import Injectable

@Injectable
class UserDao:
    # Placeholders can reference method args, self, or argument attributes,
    # e.g. {dto.age}, {self.name}
    @Select('select * from {table} where age>{age}').fill(table='user')
    async def older_than(self, age: int) -> list[UserVO]:
        ...
```

## Notes

- When a single type is declared but multiple rows are found, a warning is emitted and only the first row is returned; no rows return `None`.
- The return annotation must be a concrete type (`UserVO` or `list[UserVO]`); **do not use `UserVO | None` or `Optional[UserVO]`**, which raise `TypeError` at runtime. Whether the result is `None` is decided at runtime.
- `.fill` and placeholder rules match [Sql](./sql): never use `fill` with user input.
