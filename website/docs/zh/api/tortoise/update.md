# Update

`Insert` 的子类，用于更新语句，固定返回受影响行数。

## 签名

```python
Update(sql: str, connection_name: str = 'default')
Update.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Update

rows = await (
    Update('update {table} set age={age} where id={id}')
    .fill(table='user')
    .execute(age=21, id=1)
)
```

### 2. 顶层函数装饰器

```python
@Update('update {table} set age={age} where id={id}').fill(table='user')
async def update_age(id: int, age: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Update('update {table} set age={dto.age} where name={dto.name}').fill(table='user')
    async def update_by_dto(self, dto: UserDTO) -> int:
        ...
```

## 实现原理

- `Update` 是 `Insert` 的子类，继承其执行流程：复用 `Sql` 的解析与参数化绑定，并固定取结果元组第一项作为受影响行数。
- 异常行为同 [Sql](./sql#实现原理)。

## 注意

- 用法与 [Insert](./insert) 相同；业务值参数化绑定，`.fill` 只用于结构占位符，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
