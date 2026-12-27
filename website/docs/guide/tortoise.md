# Tortoise 工具

`fastapi_boot.tortoise_utils` 基于 Tortoise ORM 提供声明式原生 SQL：SQL 写在装饰器参数里，业务值走参数化绑定。既可以当装饰器用，也可以直接调用。

## 准备

按数据库安装可选依赖（未安装时导入会失败）：

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
```

定义模型（建议放到独立模块，例如 `models.py`），并在应用启动时初始化连接。`Sql` 系列依赖 Tortoise 已初始化的连接：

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
    # modules 里换成自己的模型模块路径
    await Tortoise.init(db_url='sqlite://db.sqlite3', modules={'models': ['models']})
    await Tortoise.generate_schemas()
    yield
    await Tortoise.close_connections()


app = provide_app(FastAPI(lifespan=lifespan), controllers=[...])
```

多数据库时，构造 `Sql` / `Select` 等时传入 `connection_name` 指定连接（默认 `default`）。

## API 一览

| 装饰器   | 用途                           | 返回值                                  |
| -------- | ------------------------------ | --------------------------------------- |
| `Sql`    | 基础装饰器，其他装饰器都基于它 | `tuple[int, list[dict]]`                |
| `Select` | 查询                           | `M` / `list[M]` / `list[dict]` / `None` |
| `Update` | 更新                           | `int`（受影响行数）                     |
| `Insert` | 插入                           | `int`（受影响行数）                     |
| `Delete` | 删除                           | `int`（受影响行数）                     |

其中 `M` 指 `pydantic.BaseModel` 或 Tortoise 的 `Model` 子类。`Update` / `Insert` / `Delete` 是 `Sql` 的语义化封装，固定返回受影响行数。

## 三种使用方式

以下示例从 `models` 模块导入上述类型（把模型定义放到 `models.py` 即可）。

### 装饰函数

返回值形态由函数注解决定：

```python
from fastapi_boot.tortoise_utils import Select

from models import User, UserVO


@Select('select * from {table}').fill(table=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### 装饰类方法

占位符可以引用方法 / 函数的任意参数（`self` 也在其中），适合把查询收敛到 DAO 类里：

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Select

from models import User, UserDTO, UserVO


@Injectable
class UserDao:
    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {dto.age} 取方法参数
    @Select('select * from {table} where age > {dto.age}').fill(
        table=User.Meta.table
    )
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### 直接调用

不经过装饰器：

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

`execute()` 的第一个位置参数决定返回类型（省略则返回 `list[dict]`），其余关键字参数按占位符名绑定，同样走参数化查询，不需要为了传值去用 `fill`。

## 返回值映射

`Select`：

| 返回注解 / `execute` 的 `expect` | 返回值                                |
| -------------------------------- | ------------------------------------- |
| 省略、`list`、`list[dict]`       | `list[dict]`                          |
| `T`（`BaseModel` / `Model`）     | `T` 或 `None`（多条时取第一条并告警） |
| `list[T]`                        | `list[T]`                             |

`Sql.execute(**kwds)` 返回 `(rows, list[dict])`；`Insert` / `Update` / `Delete` 无论注解如何都返回 `int`。

## 占位符与参数绑定

SQL 里的 `{...}` 有两种填充方式，区别在于**是否参数化**：

| 写法              | 取值时机                 | 是否参数化 | 适合                 |
| ----------------- | ------------------------ | ---------- | -------------------- |
| `.fill(**kwargs)` | 调用 `fill` 时字符串替换 | 否         | 表名、字段名等确定值 |
| 函数 / 方法参数   | 每次执行时               | 是         | 用户输入、动态条件   |
| `execute(**kwds)` | 直接调用时               | 是         | 同上                 |

占位符支持属性与下标表达式等python语句，取值来自被装饰函数或方法的实参、方法所属实例，或 `execute(**kwds)` 传入的关键字参数：`{dto.id}`、`{self.name}`、`{arr[0].a}`。

**确定的字段、表名可用 `fill`，业务值、用户请求参数走 `execute` 或被装饰函数 / 方法的参数**。`fill` 是直接字符串替换、不做转义，把用户输入直接交给 `fill` 可能会造成 SQL 注入。

## 与依赖注入配合

DAO 上叠加 `@Injectable` 后，方法装饰器照常可用，Service 里像普通类一样注入：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    dao: UserDao

    async def clear(self):
        return await self.dao.clear()
```

## 下一步

- [依赖注入](/guide/dependency-injection)：DAO 与 Service 的注册与注入
- [所有 API](/api/#tortoise-工具)：`Sql`、`Select`、`fill`、`execute` 参数
