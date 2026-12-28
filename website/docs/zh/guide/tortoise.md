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

多数据库时，构造 `Sql` / `Select` 等传入 `connection_name` 指定连接（默认 `default`）。

## API 一览

| 装饰器   | 用途                           | 返回值                                  |
| -------- | ------------------------------ | --------------------------------------- |
| `Sql`    | 基础类，其他类都基于它         | `tuple[int, list[dict]]`               |
| `Select` | 查询                          | `M` / `list[M]` / `list[dict]` / `None`  |
| `Update` | 更新                          | `int`（受影响行数）                     |
| `Insert` | 插入                          | `int`（受影响行数）                     |
| `Delete` | 删除                          | `int`（受影响行数）                     |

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

占位符可以引用方法/函数的任意参数（`self` 也在其中），适合把查询收敛到 DAO 类：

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

`execute()` 的第一个位置参数决定返回类型（省略则返回 `list[dict]`），其余关键字参数按占位符名绑定，同样走参数化查询，不需要为了传值去用 `fill`。注意 `expect` 是**仅限位置参数**。

## 返回值映射

`Select` 的返回形态由函数注解（装饰器用法）或 `execute(expect, ...)` 决定：

| 返回注解 / `expect`            | 返回值                                          |
| ------------------------------ | ----------------------------------------------- |
| 省略、`list`、`list[dict]`     | `list[dict]`                                    |
| `T`（`BaseModel` / `Model`）   | `T` 或 `None`；**多行时取第一条并发出警告**     |
| `list[T]`                      | `list[T]`                                       |

```python
# 单行：找不到返回 None；多行只取第一条并 warn
@Select('select * from {table} where id={id}').fill(table='user')
async def get_one(id: int) -> UserVO: ...
```

`Sql.execute(**kwds)` 始终返回 `(rows, list[dict])`；SQLite 下每行由 Tortoise 的 Row 转成 `dict`。`Insert` / `Update` / `Delete` 无论注解如何都返回 `int` 受影响行数。

## 占位符与参数绑定

SQL 里的 `{...}` 有两种填充方式，区别在于**是否参数化**：

| 写法              | 取值时机               | 是否参数化 | 适合                            |
| ----------------- | ---------------------- | ---------- | ------------------------------- |
| `.fill(**kwargs)` | 调用 `fill` 时直接字符串替换 | 否         | 表名、字段名、ORDER BY 列等结构 |
| 函数 / 方法参数   | 每次执行时取值         | 是         | 用户输入、动态条件              |
| `execute(**kwds)` | 直接调用时取值         | 是         | 同上                            |

占位符支持**属性与下标表达式**，取值来自被装饰函数/方法的实参、方法所属实例，或 `execute(**kwds)` 传入的关键字参数：`{dto.id}`、`{self.name}`、`{arr[0].a}`。

### 它是怎么工作的

框架会按当前数据库方言把 `{...}` 自动转换为对应占位符，执行时通过驱动做**参数化绑定**，因此用户输入天然不会产生 SQL 注入；`.fill()` 则是不带转义的直接字符串替换，只用于表名、字段名等结构。

### 安全红线

> **确定的表名、字段名等“SQL 结构”才允许 `fill`；任何来自用户/请求的业务值一律走函数参数或 `execute(**kwds)` 的参数化绑定。**

`fill` 不做任何转义，把用户输入直接交给它会导致 SQL 注入：

```python
# ❌ 危险：name 来自用户，直接字符串拼接
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ 安全：name 走参数化
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)
```

另外两点使用时机：

- `.fill()` 应在**首次装饰/执行之前**调用，之后再改 `{...}` 不会生效。
- 占位符支持 `{dto.id}`、`{self.name}`、`{arr[0].a}` 这类属性/下标表达式，取值来自方法实参或 `execute(**kwds)`；不要在模板里写复杂表达式或引用不存在的变量。

## 与依赖注入配合

DAO 上叠加 `@Injectable` 后，方法装饰器照常可用，Service 里像普通类一样注入：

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

由于 DAO 是进程级单例，方法装饰器只需在类定义时声明一次，可安全复用；`self` 也可作为占位符取值来源。

## 最佳实践

1. **结构用 `fill`，值用绑定**：表名/列名白名单化后 `fill`；所有用户输入走参数。
2. 查询集中在 DAO（`@Injectable`），Controller 只调用 Service/DAO，SQL 不散落在路由里。
3. 单条查询显式声明 `T | None`，并处理 `None`；列表查询声明 `list[T]`，注意多行告警。
4. 多数据源时在每个 `Sql`/`Select` 显式传 `connection_name`，避免连错库。
5. 在应用启动的 `lifespan` 中初始化与关闭 Tortoise 连接；热重载时注意重复 `init`。
6. 需要复杂查询（Join、聚合、分页）时优先 Tortoise ORM 的 QuerySet，原生 SQL 只用于 ORM 表达困难或性能敏感场景。

## 下一步

- [依赖注入](/guide/dependency-injection)：DAO 与 Service 的注册与注入
- [子应用](/guide/subapp)：多子应用共享进程级容器与连接
- [所有 API](/api/#tortoise-工具)：`Sql`、`Select`、`fill`、`execute` 参数
