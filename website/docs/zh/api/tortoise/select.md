# Select

`Sql` 的子类，查询结果按返回注解或 `expect` 映射为模型。

## 签名

```python
Select(sql: str, connection_name: str = 'default')
Select.execute(expect: type | None = None, /, **kwds)
```

`expect` 仅限位置参数。

## 参数

| 参数               | 类型           | 默认值      | 说明                                                       |
| ------------------ | -------------- | ----------- | ---------------------------------------------------------- |
| `sql`              | `str`          | —           | 同 [Sql](./sql)                                            |
| `connection_name`  | `str`          | `'default'` | Tortoise 连接名                                            |
| `expect`           | `type \| None` | `None`      | 非装饰器用法时期望的返回类型：`BaseModel`/`Model` 或其 `list[...]` |
| `**kwds`           | —              | —           | 填充 `{...}` 占位符的值，参数化绑定                        |

## 返回值

由注解或 `expect` 决定：

| 注解 / `expect`                  | 返回值                                              |
| -------------------------------- | --------------------------------------------------- |
| 省略、`list`、`list[dict]`       | `list[dict]`                                        |
| `T`（`BaseModel` / `Model`）     | `T` 或 `None`；多条结果取第一条并发出告警            |
| `list[T]`                        | `list[T]`（无结果时为 `[]`）                        |

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Select

# expect 必须位置传参；单条返回 UserVO 或 None
user = await (
    Select('select * from {table} where id={id}')
    .fill(table='user')
    .execute(UserVO, id=1)
)
```

### 2. 顶层函数装饰器

```python
@Select('select * from {table} where age>{age}').fill(table='user')
async def query_users(age: int) -> list[UserVO]:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # 占位符可引用方法参数、self 及参数属性，如 {dto.age}、{self.name}
    @Select('select * from {table} where age>{age}').fill(table='user')
    async def older_than(self, age: int) -> list[UserVO]:
        ...
```

## 实现原理

- `Select` 继承 `Sql`，在装饰时读取函数的 `return` 注解；直接调用 `execute(expect, ...)` 时把 `expect` 作为临时函数的 `return` 注解，因此两种写法的映射逻辑一致。
- 先复用 `Sql` 的参数绑定与执行流程拿到 `list[dict]` 结果，再按注解映射：
  - 注解省略、`list` 或 `list[dict]`：直接返回 `list[dict]`；
  - `list[T]`：逐条构造 `T(**row)`，无结果时返回 `[]`；
  - `T`（`BaseModel` / `Model`）：有结果时返回 `T(**rows[0])`，无结果时返回 `None`；若结果多于一条会发出告警并只取第一条。
- 异常行为：返回注解为联合类型（`T | None` / `Optional[T]`）时运行时抛 `TypeError`；SQL 解析、占位符求值与数据库异常行为同 [Sql](./sql#实现原理)。

## 注意

- 单行类型但查到多条时，会 `warn` 并只返回第一条；未查到时返回 `None`。
- 返回注解必须是具体类型（`UserVO` 或 `list[UserVO]`），**不要写 `UserVO | None` 或 `Optional[UserVO]`**，否则运行时会抛 `TypeError`；是否为 `None` 由运行时结果决定。
- `.fill` 与 SQL 占位符规则同 [Sql](./sql)：`fill` 禁止用于用户输入。
