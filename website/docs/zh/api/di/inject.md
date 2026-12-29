# inject

从全局容器取出已注册的 Bean。

## 签名

```python
inject(tp: type[T], name: str | None = None) -> T
```

## 参数

| 参数   | 类型                | 默认值   | 说明                                                                 |
| ------ | ------------------- | -------- | -------------------------------------------------------------------- |
| `tp`   | `type[T]`           | —        | 目标类型，与 `Injectable` / `Bean` 注册时的类型一致                   |
| `name` | `str \| None`       | `None`   | 具名 Bean 的名字；与 `Annotated[T, name]` 注册的具名 Bean 匹配        |

## 返回值

容器中该类型（或类型 + 名字）对应的单例实例，类型标注为 `T`。未注册时抛出 `InjectFailException`。

## 用法

### 按类型获取

```python
from fastapi_boot.core import inject

service = inject(UserService)
```

### 按类型 + 名字获取

```python
admin = inject(User, 'admin')
```

### 在普通函数、脚本与测试中使用

`inject` 不依赖请求上下文，可在普通函数、脚本、测试中直接调用：

```python
from fastapi_boot.core import inject


def build_report():
    service = inject(UserService)
    return service.list_users()
```

类型或名字未注册时抛出 `InjectFailException`。

## 实现原理

容器本质是一个进程级 `{key: instance}` 注册表：按类型注册时 key 为类型，按名字注册时 key 为「类型 + 名字」。`Injectable` / `Bean` 在导入期把实例写入注册表，`inject` 只是按同样的 key 查表并返回；查不到直接抛出 `InjectFailException`，不会延迟创建或自动装配。

## 注意

- 容器是进程级全局的，多个子应用共享；具名解析按 `Annotated[T, name]` 或注册名匹配。
- 未注册的类型或名字会抛出 `InjectFailException`。
