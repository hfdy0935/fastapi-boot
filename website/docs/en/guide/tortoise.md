# Tortoise Helpers

`fastapi_boot.tortoise_utils` provides declarative raw SQL built on top of Tortoise ORM: the SQL is written in decorator arguments while business values use parameterized binding. It can be used either as a decorator or called directly.

## Setup

Install the optional dependencies for your database (import fails if they are missing):

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # All
```

Define your models (a separate module such as `models.py` is recommended) and initialize the connection at application startup. The `Sql` family relies on an initialized Tortoise connection:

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
    # Replace modules with your own model module path
    await Tortoise.init(db_url='sqlite://db.sqlite3', modules={'models': ['models']})
    await Tortoise.generate_schemas()
    yield
    await Tortoise.close_connections()


app = provide_app(FastAPI(lifespan=lifespan), controllers=[...])
```

With multiple databases, pass `connection_name` when constructing `Sql` / `Select` etc. to select a connection (default `default`).

## API Overview

| Decorator   | Purpose                          | Return value                          |
| ----------- | -------------------------------- | ------------------------------------- |
| `Sql`       | Base decorator; all others build on it | `tuple[int, list[dict]]`       |
| `Select`    | Query                            | `M` / `list[M]` / `list[dict]` / `None` |
| `Update`    | Update                           | `int` (row count affected)            |
| `Insert`    | Insert                           | `int` (row count affected)            |
| `Delete`    | Delete                           | `int` (row count affected)            |

Here `M` means a `pydantic.BaseModel` or a Tortoise `Model` subclass. `Update` / `Insert` / `Delete` are semantic wrappers around `Sql` that always return the affected row count.

## Three Usage Styles

The examples below import the types from the `models` module (put your model definitions in `models.py`).

### Decorating a function

The return shape is determined by the function annotation:

```python
from fastapi_boot.tortoise_utils import Select

from models import User, UserVO


@Select('select * from {table}').fill(table=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### Decorating a class method

Placeholders can reference any parameter of the method / function (including `self`), which makes it easy to consolidate queries in a DAO class:

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Select

from models import User, UserDTO, UserVO


@Injectable
class UserDao:
    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {dto.age} reads the method argument
    @Select('select * from {table} where age > {dto.age}').fill(
        table=User.Meta.table
    )
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### Direct call

Without decorators:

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

The first positional argument of `execute()` determines the return type (omit it for `list[dict]`); remaining keyword arguments bind to placeholders by name and also use parameterized queries, so there is no need to use `fill` for values.

## Return-value Mapping

`Select`:

| Annotation / `expect` in `execute` | Return value                                  |
| ---------------------------------- | --------------------------------------------- |
| Omitted, `list`, `list[dict]`      | `list[dict]`                                  |
| `T` (`BaseModel` / `Model`)       | `T` or `None` (first row wins when multiple; a warning is emitted) |
| `list[T]`                         | `list[T]`                                     |

`Sql.execute(**kwds)` returns `(rows, list[dict])`; `Insert` / `Update` / `Delete` always return `int` regardless of annotation.

## Placeholders and Parameter Binding

There are two ways to fill `{...}` placeholders in SQL, differing in **whether binding is parameterized**:

| Style                | When the value is read          | Parameterized | Suitable for                          |
| --------------------- | ------------------------------- | ------------- | -------------------------------------- |
| `.fill(**kwargs)`     | String replacement at call time  | No            | Fixed values like table/column names  |
| Function / method args | At every execution              | Yes           | User input, dynamic conditions         |
| `execute(**kwds)`     | On direct call                  | Yes           | Same as above                          |

Placeholders support attribute access and subscript expressions; values are taken from the decorated function or method's arguments, the instance owning the method, or keyword arguments passed to `execute(**kwds)`: `{dto.id}`, `{self.name}`, `{arr[0].a}`.

**Use `fill` for fixed table/column names, and `execute` or decorated function/method arguments for business values and user request parameters.** `fill` is plain string replacement without escaping; feeding user input directly into `fill` can cause SQL injection.

## Working with Dependency Injection

After stacking `@Injectable` on a DAO, method decorators work as usual, and Services inject it like any ordinary class:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    dao: UserDao

    async def clear(self):
        return await self.dao.clear()
```

## Next Steps

- [Dependency Injection](/en/guide/dependency-injection): registering and injecting DAOs and Services
- [All API](/en/api/#tortoise-helpers): `Sql`, `Select`, `fill`, and `execute` parameters
