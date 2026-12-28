# Tortoise Helpers

`fastapi_boot.tortoise_utils` provides declarative raw SQL on top of Tortoise ORM: SQL lives in the decorator, business values are parameter-bound. Use it as a decorator or call it directly.

## Setup

Install the optional driver extra (import fails without it):

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # all
```

Define models (prefer a dedicated module such as `models.py`) and initialize connections at startup. The `Sql` family relies on an initialized Tortoise connection:

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel
from tortoise import Model, Tortoise, fields
from fastapi_boot.core import provide_app


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    age = fields.IntField()

    class Meta:
        table = 'user'


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(BaseModel):
    age: int


@asynccontextmanager
async def lifespan(app: FastAPI):
    # replace modules with your own model module path
    await Tortoise.init(db_url='sqlite://db.sqlite3', modules={'models': ['models']})
    await Tortoise.generate_schemas()
    yield
    await Tortoise.close_connections()


app = provide_app(FastAPI(lifespan=lifespan), controllers=[...])
```

With multiple databases, pass `connection_name` to `Sql` / `Select` (default `default`).

## API overview

| Decorator | Purpose                          | Return value                                  |
| --------- | -------------------------------- | --------------------------------------------- |
| `Sql`     | Base class for everything       | `tuple[int, list[dict]]`                     |
| `Select`  | Query                           | `M` / `list[M]` / `list[dict]` / `None`       |
| `Update`  | Update                          | `int` (row count)                             |
| `Insert`  | Insert                          | `int` (row count)                             |
| `Delete`  | Delete                          | `int` (row count)                             |

`M` is a `pydantic.BaseModel` or Tortoise `Model` subclass. `Update` / `Insert` / `Delete` are semantic wrappers around `Sql` that always return the affected row count.

## Three usage styles

Import the types from the `models` module below (put model definitions in `models.py`).

### Decorating a function

The return shape is driven by the annotation:

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


@Select('select * from {table}').fill(table=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### Decorating a class method

Placeholders can reference any parameter (including `self`), which makes DAO classes natural:

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Select
from models import User, UserDTO, UserVO


@Injectable
class UserDao:
    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {dto.age} reads a method parameter
    @Select('select * from {table} where age > {dto.age}').fill(
        table=User.Meta.table
    )
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### Direct calls

No decorator required:

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


async def get_by_name(name: str):
    return await (
        Select('select * from {table} where name={name}')
        .fill(table=User.Meta.table)
        .execute(UserVO, name=name)
    )
```

The first positional argument to `execute()` determines the return type (omit it for `list[dict]`); remaining keyword arguments bind by placeholder name and are parameter-bound too — no need to `fill` values. Note that `expect` is **positional-only**.

## Return mapping

`Select` maps results based on the function annotation (decorator form) or `execute(expect, ...)`:

| Annotation / `expect`          | Return value                                      |
| ------------------------------ | ------------------------------------------------- |
| Omitted, `list`, `list[dict]`  | `list[dict]`                                      |
| `T` (`BaseModel` / `Model`)    | `T` or `None`; **multiple rows → first + warning** |
| `list[T]`                      | `list[T]`                                         |

```python
# Single row: None when missing; multiple rows warn and take the first
@Select('select * from {table} where id={id}').fill(table='user')
async def get_one(id: int) -> UserVO: ...
```

`Sql.execute(**kwds)` always returns `(rows, list[dict])`; under SQLite each Tortoise row is converted to `dict`. `Insert` / `Update` / `Delete` return `int` affected rows regardless of annotation.

## Placeholders and parameter binding

`{...}` placeholders support two filling mechanisms differing in **parameterization**:

| Form              | Timing                          | Parameterized | Best for                       |
| ----------------- | ------------------------------- | ------------- | ------------------------------ |
| `.fill(**kwargs)` | Direct string replacement       | No            | Table/column names, structural  |
| Function/method args | At each execution            | Yes           | User input, dynamic conditions|
| `execute(**kwds)` | On direct call                  | Yes           | Same as above                  |

Placeholders support attribute and subscript expressions evaluated against decorated function/method arguments, the instance (`self`), or `execute(**kwds)` keywords: `{dto.id}`, `{self.name}`, `{arr[0].a}`.

### How it works

The framework converts `{...}` placeholders to the current database dialect and binds values through the driver at execution, so user input cannot cause SQL injection. `.fill()`, by contrast, is plain string replacement with no escaping; use it only for structural SQL such as table/column names.

### Security rule

> Use `fill` **only for confirmed SQL structure** such as table/column names. Business values and any user/request input must go through function arguments or `execute(**kwds)` parameter binding.

`fill` does no escaping; passing user input to it directly enables SQL injection:

```python
# ❌ Dangerous: user-controlled name via string replacement
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ Safe: name is parameter-bound
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)
```

Also note timing:

- Call `.fill()` **before first decoration/execution**; later changes to `{...}` no longer take effect.
- Placeholders support attribute/subscript expressions such as `{dto.id}`, `{self.name}`, `{arr[0].a}`, taking values from method arguments or `execute(**kwds)`; do not write complex expressions or reference variables that do not exist.

## Working with dependency injection

Adding `@Injectable` to a DAO keeps method decorators working; inject it into Services like any normal class:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table='user')
    async def get(self, id: int) -> UserVO: ...


@Injectable
class UserService:
    dao: UserDao

    async def find(self, id: int):
        return await self.dao.get(id)
```

DAOs are process singletons; the decorated wrapper functions are created once at class definition and safely reusable. `self` is among the arguments available to placeholder evaluation.

## Best practices

1. **Structure via `fill`, values via binding**: whitelist table/column names for `fill`; bind all user input.
2. Centralize queries in `@Injectable` DAOs; Controllers call Service/DAO and SQL never scatters across routes.
3. Declare single-row queries as `T | None` and handle `None`; declare lists as `list[T]` and heed the multiple-row warning.
4. Pass `connection_name` explicitly on every `Sql`/`Select` with multiple databases.
5. Initialize and close Tortoise in the startup `lifespan`; watch for repeated `init` under reload.
6. Prefer Tortoise QuerySets for joins, aggregation and pagination; reserve raw SQL for ORM-hard or performance-critical queries.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): registering and injecting DAOs and Services
- [Sub-applications](/en/guide/subapp): sharing the process-wide container and connections
- [All API](/en/api/#tortoise-helpers): `Sql`, `Select`, `fill`, `execute` reference
