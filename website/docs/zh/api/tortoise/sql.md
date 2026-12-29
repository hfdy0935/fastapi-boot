# Sql

执行原生 SQL，支持直接调用、顶层函数装饰器与 DAO 方法装饰器三种写法。使用前需安装 Tortoise 可选依赖并完成初始化。

## 签名

```python
Sql(sql: str, connection_name: str = 'default')
```

## 参数

| 参数               | 类型  | 默认值      | 说明                                                                       |
| ------------------ | ----- | ----------- | -------------------------------------------------------------------------- |
| `sql`              | `str` | —           | 原始 SQL，用 `{表达式}` 占位，表达式以函数参数（含 `self`）求值，支持 `{dto.id}`、`{arr[0]}`、`{age + 1}` 等 |
| `connection_name`  | `str` | `'default'` | Tortoise 连接名                                                            |

实例方法：

| 方法                | 说明                                                         |
| ------------------- | ------------------------------------------------------------ |
| `fill(**kwds)`      | 直接字符串替换占位符，仅用于表名、字段名等结构，返回自身便于链式 |
| `execute(**kwds)`   | 直接执行，业务值按参数化查询绑定，返回 `tuple[int, list[dict]]` |
| `__call__(func)`    | 装饰函数/方法，占位符从实参取值（支持 `{dto.id}` 表达式）     |

## 返回值

- `await execute(...)` / 被装饰函数：固定返回 `tuple[int, list[dict]]`，即**影响行数**与**结果行列表**（SQLite 结果会转为 `dict`）。
- `fill(...)`：返回 `self`，可继续链式调用。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`；`fill` 只用于表名等结构占位符。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Sql

rows, result = await (
    Sql('select * from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. 顶层函数装饰器

```python
@Sql('select * from {table} where id={id}').fill(table='user')
async def get_user_by_id(id: int):
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Sql('select * from {table} where name={name}').fill(table='user')
    async def get_by_name(self, name: str):
        ...
```

> **SQL 解析时机**：占位符与数据库方言（SQLite `?`、MySQL `%s`、PostgreSQL `$1`）在首次调用时解析，`Sql` / `Select` / `Insert` / `Update` / `Delete` 均可直接在模块顶层装饰；Tortoise 初始化见[安装与初始化](/guide/tortoise#安装与初始化)。

## 参数绑定与安全

`{...}` 有两种填充方式：

| 写法 | 是否参数化 | 适合 |
| --- | --- | --- |
| `.fill(**kwargs)` | 否，直接字符串替换 | 表名、字段名、ORDER BY 列等结构 |
| 函数参数 / `execute(**kwds)` | 是，驱动绑定 | 用户输入、动态条件 |

> **只有确定的 SQL 结构才允许 `fill`；任何用户/请求带来的业务值一律走函数参数或 `execute` 的参数化绑定。** `fill` 不做转义：

```python
# ❌ name 来自用户，直接拼接（fill 不做转义）
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ 直接调用：name 走 execute 参数化绑定
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ 函数/方法装饰器：{name} 从函数参数取值，同样走参数化绑定
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO 方法装饰器同理，`{name}` 取方法参数（如 `async def get_by_name(self, name: str)`），不要改用 `fill(name=...)`。

`.fill()` 必须在首次装饰/执行之前调用，之后再改 `{...}` 不会生效。

## 实现原理

- `Sql` 构造时保存 `strip()` 后的 SQL，并用正则匹配 `{...}` 占位符；**首次调用**（装饰器包装或 `execute`）时才把 `{...}` 按数据库方言替换为占位符（SQLite `?`、MySQL/PG `%s`、PostgreSQL 再转为 `$1`、`$2`…），之后复用已格式化的 SQL，不会重复解析。
- `fill` 直接用 `str.replace` 替换结构占位符；业务值由函数参数或 `execute(**kwds)` 收集，占位符表达式（如 `dto.id`、`self.name`、`age + 1`、`ids[0]`）以函数/方法参数（含 `self`）为命名空间用 `eval` 求值（可写任意 Python 表达式，访问不到模块级全局变量），结果作为参数列表传给 Tortoise 连接的 `execute_query`，由驱动做参数化绑定。
- `execute(**kwds)` 内部借助临时函数签名复用与装饰器相同的执行路径，因此直接调用与装饰器写法行为一致。
- 返回值来自 Tortoise `execute_query` 的 `(影响行数, 结果行)`；SQLite 下结果行会逐条转为 `dict`。
- 异常行为：Tortoise 连接未初始化或 `connection_name` 不存在时由 Tortoise 抛错；占位符表达式引用不存在的参数或求值失败时会抛异常；数据库执行异常原样向上抛出。

## 注意

- `{...}` 占位符会按数据库方言自动转换为占位符（SQLite `?`、MySQL/PG `%s`、PostgreSQL `$1`…），执行时值走参数化绑定，可防注入。
- `.fill` 是无转义的直接替换，**禁止用于用户输入**，只能用于表名、字段名等结构。
- `Select` 的返回值映射规则见 [Select](/api/tortoise/select)；`Insert` / `Update` / `Delete` 始终返回受影响行数，见 [Insert](/api/tortoise/insert)。
