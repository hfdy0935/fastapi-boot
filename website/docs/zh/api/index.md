# 所有 API

## 导出列表

```python
from fastapi_boot.core import (
    # 应用
    provide_app,
    # 路由
    Controller, Prefix,
    Get, Post, Put, Delete, Head, Patch, Trace, Options,
    Req, WebSocket as WS,   # WS 是 WebSocket 路由装饰器的别名
    # 依赖注入
    Injectable, Bean, inject, use_dep,
    # 中间件
    use_http_middleware, use_ws_middleware,
)

# Tortoise 工具
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete as SqlDelete
```

## 应用

### provide_app

`provide_app(app=None, controllers=[])`：创建并组装 `FastAPI` 实例，`controllers` 中的视图会在此时挂载。

| 参数          | 说明                                                         |
| ------------- | ------------------------------------------------------------ |
| `app`         | 已有的 `FastAPI` 实例；不传则新建。传实例时只做路由挂载       |
| `controllers` | 控制器类与顶层视图函数列表，未传入的视图不会被挂载           |

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# 直接新建
app = provide_app(controllers=[UserController])

# 或传入已配好 lifespan / 异常处理器的实例
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

返回标准 `FastAPI`，可继续 `add_middleware`、`mount`、`add_exception_handler`、`include_router` 等。

## 路由

### 路由装饰器通用参数

`Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` 的参数与 FastAPI 的路由参数一致：

| 参数                                           | 说明                                             |
| ---------------------------------------------- | ------------------------------------------------ |
| `path`                                         | 路由路径，默认 `''`                              |
| `methods`                                      | 仅 `Req` 支持，默认 `['GET']`                    |
| `response_model`                               | 响应模型                                         |
| `status_code`                                  | 响应状态码                                       |
| `tags`                                         | OpenAPI 标签                                     |
| `dependencies`                                 | 路由级依赖                                       |
| `summary` / `description`                      | 接口摘要 / 详细描述                              |
| `response_description`                         | 响应描述，默认 `Successful Response`             |
| `responses`                                    | 额外响应                                         |
| `deprecated`                                   | 是否标记废弃                                     |
| `operation_id`                                 | OpenAPI operationId                              |
| `response_model_include` / `response_model_exclude` | 响应字段过滤                              |
| `response_model_by_alias`                      | 是否按别名序列化，默认 `True`                    |
| `response_model_exclude_unset` / `_defaults` / `_none` | 响应模型序列化选项                        |
| `include_in_schema`                            | 是否出现在接口文档，默认 `True`                  |
| `response_class`                               | 响应类，默认 `JSONResponse`                      |
| `name`                                         | 路由名称                                         |
| `callbacks` / `openapi_extra`                  | OpenAPI 扩展                                     |
| `generate_unique_id_function`                  | operationId 生成器                               |

`Controller` 实例上的 `.get(...)` / `.api_route(...)` 还额外支持 `route_class_override`（自定义 `APIRoute`）。

```python
@Get('/users', response_model=list[UserVO], tags=['用户'], summary='查询全部用户')
async def list_users():
    ...
```

### Req

通用请求装饰器，用 `methods` 指定一个或多个方法：

```python
from fastapi_boot.core import Controller, Req

@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id}
```

### WebSocket（别名 WS）

参数：`path`、`name`、`dependencies`。

```python
from fastapi import WebSocket
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

## 控制器

### Controller

`Controller(prefix='', *, ...)` 与 `APIRouter` 参数一致，常用：

| 参数                       | 说明                             |
| -------------------------- | -------------------------------- |
| `prefix`                   | 路径前缀，不要以 `/` 结尾        |
| `tags`                     | 本组路由的 OpenAPI 标签          |
| `dependencies`             | 本组路由的依赖                   |
| `default_response_class`   | 默认响应类                       |
| `responses`                | 额外响应                         |
| `deprecated`               | 是否废弃                         |
| `include_in_schema`        | 是否出现在接口文档，默认 `True`  |
| `redirect_slashes`         | 是否自动重定向斜杠，默认 `True`  |

其余参数与 `APIRouter` 一致。

两种用法：

```python
from fastapi_boot.core import Controller, Get

# 装饰类（多接口）
@Controller('/user', tags=['用户'])
class UserController:
    service: UserService    # 类属性注入

    @Get('/all')
    async def get_all(self):
        ...

# 装饰单个函数
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

### Prefix

`Prefix(prefix='')`：在 Controller 内部划分隔离块，可任意层嵌套；路径直接拼接，`use_dep`、中间件、类属性注入均按层隔离。

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

## 依赖注入

### Injectable

`Injectable(cls)` 或 `Injectable(name)(cls)`：把类实例注册为 Bean，装饰时即创建单例。

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### Bean

`Bean(func)` 或 `Bean(name)(func)`：把工厂函数的返回值注册为 Bean。返回值必须有类型注解：

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### inject

`inject(tp, name=None)`：从容器中取出依赖，未注册时抛 `InjectFailException`。

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

### use_dep

`use_dep(dependency, use_cache=True)`：作为类属性声明请求级依赖，结果在请求时写到 `self.<属性名>`。

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

| 参数         | 说明                                                     |
| ------------ | -------------------------------------------------------- |
| `dependency` | 依赖函数，内部即 `Depends(dependency)`                   |
| `use_cache`  | 是否复用同一请求内的结果，与 `Depends` 同名参数一致，默认 `True` |

## 中间件

### use_http_middleware

`use_http_middleware(*dispatches)`：本层 HTTP 中间件，函数签名 `(request, call_next)`，必须是异步函数。多个中间件为洋葱模型，后传入的在外层。

```python
@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(http_middleware_1, http_middleware_2)

    @Get()
    def ping(self):
        return 'ok'
```

### use_ws_middleware

`use_ws_middleware(*dispatches, only_message=False)`：本层 WebSocket 中间件，函数签名 `(websocket, call_next)`。

| 参数           | 说明                                                               |
| -------------- | ------------------------------------------------------------------ |
| `dispatches`   | 中间件函数，顺序同样为后传入在外层                                 |
| `only_message` | `False`：连接、发送、断开等全部事件都进入；`True`：只有发送消息时进入 |

```python
@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        ...
```

## Tortoise 工具

需要先安装可选依赖并初始化 Tortoise，见 [Tortoise 工具](/guide/tortoise)。

### Sql

`Sql(sql, connection_name='default')`：执行原生 SQL，返回 `(rows, list[dict])`。

| 方法                 | 说明                                                         |
| -------------------- | ------------------------------------------------------------ |
| `fill(**kwds)`       | 直接字符串替换占位符，仅用于表名、字段名等结构，返回自身便于链式调用 |
| `execute(**kwds)`    | 直接执行，业务值按参数化查询绑定                             |
| `__call__(func)`     | 装饰函数或方法，占位符从实参取值                             |

### Select

返回形态由注解或 `execute` 的第一个位置参数决定：

| 注解 / `expect`                | 返回值                                    |
| ------------------------------ | ----------------------------------------- |
| 省略、`list`、`list[dict]`     | `list[dict]`                              |
| `T`（`BaseModel` / `Model`）   | `T` 或 `None`，多条结果时取第一条并告警   |
| `list[T]`                      | `list[T]`                                 |

```python
await Select('select * from {table} where id={id}').fill(table='user').execute(
    UserVO, id=1
)
```

`expect` 只能按位置传入；`Select` 与 `Sql` 一样支持 `connection_name` 参数（默认 `default`）。

### Insert / Update / Delete

用法与 `Sql` 相同，返回值统一为 `int`（受影响行数）。

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

## 下一步

- 回到[快速开始](/guide/)串一遍完整流程
- 查看[依赖注入](/guide/dependency-injection)与[公共依赖](/guide/common-dependency)的使用场景
