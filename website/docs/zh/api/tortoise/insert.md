# Insert

`Sql` 的子类，用于插入语句，固定返回受影响行数。

## 签名

```python
Insert(sql: str, connection_name: str = 'default')
Insert.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Insert

rows = await (
    Insert('insert into {table} (name, age) values ({name}, {age})')
    .fill(table='user')
    .execute(name='foo', age=20)
)
```

### 2. 顶层函数装饰器

```python
@Insert('insert into {table} (name, age) values ({name}, {age})').fill(table='user')
async def insert_user(name: str, age: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # {dto.name} 引用方法参数 dto 的属性
    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(table='user')
    async def create(self, dto: UserDTO) -> int:
        ...
```

## 实现原理

- `Insert` 是 `Sql` 的子类，复用 `Sql` 的 SQL 解析、占位符填充与参数化绑定流程。
- 装饰器包装与 `execute(**kwds)` 都只取 `Sql` 返回元组中的第一项（影响行数），丢弃结果行；函数返回注解不参与结果转换。
- 异常行为同 [Sql](./sql#实现原理)：连接未初始化、占位符表达式求值失败或数据库执行异常都会向上抛出。

## 注意

- 业务值通过 `execute(**kwds)` 参数化绑定；表名等结构占位符才使用 `.fill`，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
