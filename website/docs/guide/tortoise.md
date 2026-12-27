# Tortoise 工具

`fastapi_boot.tortoise_utils` 提供了一组基于 Tortoise ORM 的声明式 SQL 工具：既可以当装饰器用，也可以直接调用。

## API 一览

| 装饰器   | 用途                           | 返回值                                  |
| -------- | ------------------------------ | --------------------------------------- |
| `Sql`    | 基础装饰器，其他装饰器都基于它 | `tuple[int, list[dict]]`                |
| `Select` | 查询                           | `M` / `list[M]` / `list[dict]` / `None` |
| `Update` | 更新                           | `int`（受影响行数）                     |
| `Insert` | 插入                           | `int`（受影响行数）                     |
| `Delete` | 删除                           | `int`（受影响行数）                     |

其中 `M` 指 `pydantic.BaseModel` 或 Tortoise 的 `Model`。`Sql` 是底层装饰器，其余三个是它的语义化封装，并对返回值做了相应处理。

## 三种使用方式

### 装饰函数

返回值形态由函数注解决定：

```python
from fastapi_boot.tortoise_utils import Select

@Select('select * from {user}').fill(user=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### 装饰类方法

SQL 占位符里可以引用方法 / 函数的任意参数（`self` 也在其中），适合把查询收敛到 DAO 类里：

```python
from fastapi_boot.tortoise_utils import Select, Delete

@Select('select * from {user} where name={name}').fill(user=User.Meta.table)
async def get_user_by_name(name: str) -> UserVO | None: ...

class UserDao:
    table = User.Meta.table

    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {self.table} 取实例（类）属性，{dto.age} 取方法参数
    @Select('select * from {self.table} where age>{dto.age}')
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### 直接调用

不经过装饰器：

```python
@Injectable
class UserDao:
    async def get_by_name(self, name: str):
        return await (
            Select('select * from {user} where name={name}')
            .fill(user=User.Meta.table)
            .execute(list[UserVO], name=name)
        )
```

`execute()` 的第一个位置参数决定返回类型（省略则返回 `list[dict]`），其余关键字参数按占位符名绑定，同样走参数化查询，不需要为了传值去用 `fill`。

## 参数占位与注入

SQL 里的 `{...}` 有两种填充方式，区别在于**是否参数化**：

| 写法                     | 机制                           | 是否参数化 | 适合                 |
| ------------------------ | ------------------------------ | ---------- | -------------------- |
| `.fill(**kwargs)`        | 调用 `fill` 时直接字符串替换   | 否         | 表名、字段名等确定值 |
| 函数/方法参数、execute() | 每次执行时取值，绑定为查询参数 | 是         | 用户输入、动态条件   |

占位符支持属性与下标表达式，取值来自被装饰函数或方法的实参，或直接调用 `execute(**kwds)` 时传入的关键字参数：`{self.table}`、`{dto.id}`、`{arr[0].a.b.c}`。

`fill` 是直接替换，值原样拼进 SQL；装饰函数、装饰类方法或 `execute(**kwds)` 传入的值才是参数化查询。为避免 SQL 注入：建议结构部分（表名、字段名）用 `fill`，所有业务值——尤其是用户输入——都通过参数传入。

方法装饰器可以叠加在 `@Injectable` 的 DAO 上，与[依赖注入](/guide/dependency-injection)配合使用。
