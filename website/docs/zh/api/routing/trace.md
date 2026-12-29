# Trace

注册 `TRACE` 方法路由的装饰器。

## 签名

```python
Trace(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/debug').trace('/trace')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Trace, provide_app


@Controller('/debug')
class DebugController:
    @Trace('/trace')
    async def trace_endpoint(self):
        return {'method': 'TRACE'}


app = provide_app(controllers=[DebugController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Trace, provide_app


@Trace('/debug/trace')
async def trace_endpoint():
    return {'method': 'TRACE'}


app = provide_app(controllers=[trace_endpoint])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/debug').trace('/trace')
async def trace_debug():
    return 'trace'


app = provide_app(controllers=[trace_debug])
```

最终路径为 `/debug/trace`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 部分 HTTP 客户端与代理默认不允许 `TRACE`，实际可用性取决于部署链路。
