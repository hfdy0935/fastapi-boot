# Delete

`Insert` 的子类，用于删除语句，固定返回受影响行数，从 `fastapi_boot.tortoise_utils` 直接以 `Delete` 导出。

## 签名

```python
Delete(sql: str, connection_name: str = 'default')
Delete.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. 顶层函数装饰器

```python
@Delete('delete from {table} where id={id}').fill(table='user')
async def delete_user(id: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Delete('delete from {table} where name={name}').fill(table='user')
    async def delete_by_name(self, name: str) -> int:
        ...
```

## 实现原理

- `Delete` 是 `Insert` 的子类，继承其执行流程：复用 `Sql` 的解析与参数化绑定，并固定取结果元组第一项作为受影响行数。
- 异常行为同 [Sql](./sql#实现原理)。

## 注意

- 用法与 [Insert](./insert) 相同；业务值参数化绑定，`.fill` 只用于表名等结构占位符，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
- 与 `fastapi_boot.core.Delete`（HTTP DELETE 路由装饰器）不是同一个类，按导入路径区分；同一文件需要同时使用两者时，可自行起别名（如 `from fastapi_boot.tortoise_utils import Delete as SqlDelete`）。
