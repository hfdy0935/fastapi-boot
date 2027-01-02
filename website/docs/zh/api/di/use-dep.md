# use_dep

作为类属性声明请求级依赖，结果在请求时写入 `self.<属性名>`。

## 签名

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

## 参数

| 参数              | 类型                                                                          | 默认值  | 说明                                                                                          |
| ----------------- | ----------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `dependency`      | `Callable \| None`                                                            | —       | 依赖函数；内部即 `Depends(dependency)`，参数可由 FastAPI 解析                                  |
| `use_cache`       | `bool`                                                                        | `True`  | 是否复用同一请求内的结果，与 FastAPI 一致                                                     |
| `scope`           | `'function' \| 'request' \| 'lifespan' \| None`                              | `None`  | yield 依赖生命周期；`None` 同 FastAPI；`lifespan` 时 `use_cache` 必须为 `True`               |
| `max_concurrency` | `int \| None`                                                                 | `None`  | 依赖最大并发调用数；同一 `use_dep` 对象跨本层路由共享限额                                     |

## 返回值

返回一个 `Depends` 占位对象（类型标注为 `T`），只能作为类属性使用；请求处理时由框架解析并把结果写入实例属性。不能在普通函数体内调用取值。

## 用法

### 基本用法

```python
from fastapi import Request
from fastapi_boot import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

### yield 依赖与 scope

`scope` 控制 yield 依赖的生命周期：`function` / `request` / `lifespan`；`None` 时沿用 FastAPI 默认，`lifespan` 时 `use_cache` 必须为 `True`。

```python
from fastapi_boot import Controller, Get, use_dep


def get_db():
    resource = ...
    try:
        yield resource
    finally:
        ...  # 释放资源


@Controller('/user')
class UserController:
    db = use_dep(get_db, scope='request')

    @Get('/')
    def list_users(self):
        return self.db
```

### max_concurrency

`max_concurrency` 限制该依赖的最大并发调用数，同一 `use_dep` 对象对本层所有路由统一生效：

```python
from fastapi_boot import Controller, Get, use_dep


def load_report():
    ...


@Controller('/report')
class ReportController:
    data = use_dep(load_report, max_concurrency=5)

    @Get('/')
    def read(self):
        return self.data
```

### HTTP 与 WebSocket

HTTP 与 WebSocket 路由都适用；依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，行为与原生 `Depends` 一致。

## 注意

- 等价于在本层每个接口上使用原生 `Depends`，校验、异常、缓存、`yield` 清理与并发限制行为完全一致，只是结果通过 `self.<属性名>` 读取。
- 不能在普通函数体内调用取值。
- MCP 差异：`endpoint` 模式下 `use_dep` 依赖会自动双挂 FastMCP `Depends` 并在 MCP 调用时执行；只有 `use_dep` 生成的参数会被处理，形参上手动写的 `Depends` 不会自动加。依赖函数的参数由 FastMCP 解析，解析不了（如 `Request`）会报错。`route` 模式内部走 FastAPI HTTP 请求，依赖按 HTTP 规则正常解析。详见 [MCPTool API](/api/mcp/mcp-tool#情况与边界)与[MCP 依赖行为](/guide/mcp#依赖depends在两种模式下的差别)。
