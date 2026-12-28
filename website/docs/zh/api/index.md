# 所有 API

本页按模块列出 `fastapi_boot.core` 与 `fastapi_boot.tortoise_utils` 的全部公开 API，每个条目包含**签名、参数表、用法与注意**；完整示例见对应指南章节。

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
    # MCP
    MCPTool,
)

# Tortoise 工具
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete as SqlDelete
```

> 内部模块（`core/routing.py`、`core/model.py`、`core/const.py`、`core/DI.py` 等）不在公开 API 承诺范围内，版本升级可能调整，请勿直接依赖。

## 应用

### provide_app

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

创建并组装 `FastAPI` 实例。`controllers` 中的视图会在此时挂载，MCP 工具也在此时注册。

| 参数          | 说明                                                                 |
| ------------- | -------------------------------------------------------------------- |
| `app`         | 已有的 `FastAPI` 实例；不传则新建。传实例时只做路由/中间件/工具挂载    |
| `controllers` | 控制器类、顶层函数视图的列表；未传入的视图不会被挂载                  |
| `mcp`         | 已有的 `FastMCP` 实例（通常由 `app.mcp()` 创建）；不传则在注册首个 `MCPTool` 工具时惰性创建 |

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# 直接新建
app = provide_app(controllers=[UserController])

# 或传入已配好 lifespan / 异常处理器的实例
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

**说明**：装饰器只登记配置，`provide_app` 时统一挂载路由、中间件与 MCP 工具；未显式传入 `mcp` 时，同一应用内的多个 `MCPTool` 会共享同一个自动创建的 FastMCP 实例与 `/mcp` 端点。返回的是标准 `FastAPI`，可继续 `add_middleware`、`mount`、`add_exception_handler`、`include_router` 等。

**注意**：`controllers` 是显式登记，不是自动扫描；传入的类/函数必须已被导入，否则不会挂载。

## 路由

### 路由装饰器通用参数

`Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` 的参数与 FastAPI 路由参数一致，未知参数会原样透传。

| 参数                                           | 说明                                             |
| ---------------------------------------------- | ------------------------------------------------ |
| `path`                                         | 路由路径，默认 `''`                              |
| `methods`                                      | 仅 `Req` 支持，默认 `['GET']`                    |
| `response_model`                               | 响应模型                                         |
| `status_code`                                  | 响应状态码                                       |
| `tags`                                         | OpenAPI 标签，默认空列表                         |
| `dependencies`                                 | 路由级依赖（标准 FastAPI `Depends`）             |
| `summary` / `description`                      | 接口摘要 / 详细描述                              |
| `response_description`                        | 响应描述，默认 `Successful Response`             |
| `responses`                                    | 额外响应声明                                     |
| `deprecated`                                   | 是否标记废弃                                     |
| `operation_id`                                 | OpenAPI operationId                              |
| `response_model_include` / `exclude`          | 响应字段过滤                                     |
| `response_model_by_alias`                      | 是否按别名序列化，默认 `True`                    |
| `response_model_exclude_unset` / `_defaults` / `_none` | 响应模型序列化选项                       |
| `include_in_schema`                            | 是否出现在接口文档，默认 `True`                  |
| `response_class`                               | 响应类，默认 `JSONResponse`                      |
| `name`                                         | 路由名称（用于 `url_path_for`）                  |
| `callbacks` / `openapi_extra`                  | OpenAPI 扩展                                      |
| `generate_unique_id_function`                  | operationId 生成器                              |
| `strict_content_type`                          | 无 `Content-Type` 时是否严格拒绝解析 JSON body，默认 `Default(True)`，未显式设置时继承上层 |
| `max_body_size`                                | 请求体大小上限（字节），`None` 表示不限/继承；`0` 仅允许空 body |
| `form_limits`                                  | 表单解析限制 dict：`max_fields` / `max_files` / `max_part_size` |

`Controller` 实例上的 `.get(...)` / `.api_route(...)` 还额外支持 `route_class_override`（自定义 `APIRoute`）。

```python
@Get('/users', response_model=list[UserVO], tags=['用户'], summary='查询全部用户')
async def list_users():
    ...
```

**说明**：这些装饰器是对应 HTTP 方法的薄封装，参数与 FastAPI 路由一致；路由级未显式设置 `strict_content_type` 等限制时，会继承 `Controller` / app 上的配置。

**注意**：

- 路径参数写法遵循 Starlette，如 `/{item_id}`；动态段与中间件路径匹配存在已知限制，见[中间件匹配规则](/guide/middleware#匹配规则)。
- `form_limits` 超限时 FastAPI 返回 **400**；缺少必填表单字段返回 **422**。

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

**说明**：传入多个 `methods` 时会注册多条同路径路由，每个方法各一条。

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

**说明**：WebSocket 中间件在连接处理时包装发送方向，见[中间件](/guide/middleware#websocket-中间件)。

**注意**：WS 路由不会注册为 MCP 工具；在 WS 端点上叠加 `MCPTool` 会产生 `invalid MCP decorator usage` 警告（设计如此）。

## 控制器

### Controller

```python
Controller(
    prefix: str = '',
    *,
    tags=None, dependencies=None, default_response_class=Default(JSONResponse),
    responses=None, callbacks=None, routes=None, redirect_slashes=True,
    default=None, dependency_overrides_provider=None, route_class=APIRoute,
    on_startup=None, on_shutdown=None, lifespan=None, deprecated=None,
    include_in_schema=True, generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True, max_body_size=None, form_limits=None,
)
```

`Controller` 继承自 `fastapi.APIRouter`，除下列常用参数外，其余参数与 `APIRouter` 完全一致并原样透传。

| 参数                       | 说明                             |
| -------------------------- | -------------------------------- |
| `prefix`                   | 路径前缀，**建议单段且不以 `/` 结尾**；多段前缀有已知拼接问题，见[路由边界](/guide/routing#路径拼接规则与实测边界) |
| `tags`                     | 本组路由的 OpenAPI 标签          |
| `dependencies`             | 本组路由的原生 FastAPI 依赖      |
| `default_response_class`   | 默认响应类                       |
| `responses`                | 额外响应                         |
| `deprecated`               | 是否废弃                         |
| `include_in_schema`        | 是否出现在接口文档，默认 `True`  |
| `redirect_slashes`         | 是否自动重定向斜杠，默认 `True`  |
| `strict_content_type`      | 本组路由的 Content-Type 严格校验，默认 `True`（`Default` 继承） |
| `max_body_size`            | 本组请求体大小上限（字节），`None` 表示继承/不限 |
| `form_limits`              | 本组表单解析限制 dict            |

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

# 装饰单个函数（链式 FBV）
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

**说明**：装饰类时会递归扫描类中的方法与 `@Prefix` 块，创建实例并挂到该 Controller 的路由上，最后由 `provide_app` 统一加入 app；链式 `.get(...)` 等则直接挂在该实例上，多段前缀也能正确拼接。`prefix` 不要以 `/` 结尾，否则 FastAPI 会拒绝。

### Prefix

```python
Prefix(prefix: str = '')
```

在 Controller 内部划分隔离块，可任意层嵌套；路径直接拼接，`use_dep`、中间件、类属性注入均按层隔离。

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

**说明**：`@Prefix('/v1')` 会给块内路径统一加前缀；无参 `@Prefix()` 只用于隔离配置、不增加路径。每层的依赖与中间件各自独立。

## 依赖注入

### Injectable

```python
Injectable(cls)            # 按类型注册
Injectable(name)(cls)      # 按 类型 + 名字 注册
```

把类实例注册为 Bean，装饰时即创建单例。

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

**说明**：装饰时立即按构造参数与“只注解无赋值”的类属性完成注入并创建单例，以类型（或类型 + 名字）存入全局容器；重复注册会告警并替换。

### Bean

```python
Bean(func)                 # 返回值按返回注解类型注册
Bean(name)(func)           # 按 类型 + 名字 注册
```

把工厂函数的返回值注册为 Bean。**返回值必须有类型注解**，否则装饰时 `AssertionError`。

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

**说明**：与 `Injectable` 一样会注入工厂参数，再把返回值按注解类型注册。适合第三方类、复杂初始化与多实现。

### inject

```python
inject(tp: type[T], name: str | None = None) -> T
```

从容器取出依赖；未注册抛 `InjectFailException`。

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

**注意**：容器是进程级全局的，多子应用共享；`name` 匹配 `Annotated[T, name]` 注册的具名 Bean。

### use_dep

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

作为类属性声明请求级依赖，结果在请求时写到 `self.<属性名>`。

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

| 参数             | 说明                                                     |
| ---------------- | -------------------------------------------------------- |
| `dependency`     | 依赖函数；内部即 `Depends(dependency)`                  |
| `use_cache`      | 是否复用同一请求内的结果，默认 `True`，与 FastAPI 一致   |
| `scope`          | yield 依赖生命周期：`function` / `request` / `lifespan`，`None` 同 FastAPI；`lifespan` 时 `use_cache` 必须为 `True` |
| `max_concurrency` | 依赖最大并发调用数；同一 `use_dep` 对象跨本层路由共享限额 |

**说明**：等价于在本层每个接口上使用原生 `Depends`，校验、异常、缓存、`yield` 清理与并发限制行为完全一致，只是结果通过 `self.<属性名>` 读取。

**MCP 差异**：无参依赖会额外双挂 FastMCP `Depends` 并在 MCP 调用时执行；带参依赖不双挂，退化为普通工具入参。见[MCP 依赖行为](/guide/mcp#use_dep-依赖在-mcp-侧的行为)。

**并发注意**：Controller 实例全局共享，结果写入同一实例属性；异步端点若在首个 `await` 之后才读 `self.<name>`，并发请求可能串值。请在首个 `await` 前捕获到局部变量，或改用原生 `Depends` 参数。详见[共享实例的并发注意](/guide/common-dependency#共享实例的并发注意)。

## 中间件

### use_http_middleware

```python
use_http_middleware(*dispatches: Callable[[Request, Callable], Any])
```

声明本层 HTTP 中间件，函数签名 `(request, call_next)`，必须是异步函数。多个中间件为洋葱模型，**后传入的在外层**。

```python
@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(http_middleware_1, http_middleware_2)

    @Get()
    def ping(self):
        return 'ok'
```

**说明**：仅作用于本层声明过的接口，按最终路径与方法匹配后以洋葱模型包裹；全局中间件请直接用 `app.add_middleware`。

**限制**：动态路径（`{param}`）模板与实际路径不相等时不命中；重复 `url + method` 会叠加。详见[匹配规则](/guide/middleware#匹配规则)。

### use_ws_middleware

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable], Any],
    only_message: bool = False,
)
```

声明本层 WebSocket 中间件，函数签名 `(websocket, call_next)`。

| 参数           | 说明                                                               |
| -------------- | ------------------------------------------------------------------ |
| `dispatches`   | 中间件函数，顺序同样为后传入在外层                                  |
| `only_message` | `False`：连接、发送、断开等全部事件；`True`：只有发送消息时进入     |

```python
@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        ...
```

**说明**：只包装 WebSocket 的发送方向；`only_message=True` 时连接、断开等事件直接放行。

## MCP

使用前需安装 `fastapi-boot[mcp]`，完整说明见 [MCP 工具](/guide/mcp)。

### MCPTool

```python
MCPTool(
    name: str | None = None,
    *,
    version: str | int | None = None,
    title: str | None = None,
    description: str | None = None,
    icons: list[mcp_types.Icon] | None = None,
    tags: set[str] | None = None,
    output_schema: dict[str, Any] | EllipsisType | None = ...,
    annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    app: AppConfig | dict[str, Any] | bool | None = None,
    task: bool | TaskConfig | None = None,
    timeout: float | None = None,
    auth: AuthCheck | list[AuthCheck] | None = None,
    run_in_thread: bool = True,
)
```

装饰器工厂，叠加在普通 Controller 的 HTTP 路由装饰器**外层**，把该 endpoint 注册为 MCP 工具；也支持链式装饰单个顶层函数 `@MCPTool() @Controller('/x').get('/y')` 或裸 `@Get` 顶层函数（需加入 `provide_app(controllers=[...])`）。工具名默认取函数名（可由位置参数或 `name` 指定），入参 Schema 由签名自动生成，docstring 或 `description` 作为工具描述。其余参数与 FastMCP `tool()` 关键字参数一一对应。

```python
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# 链式单个 endpoint（顶层函数需加入 controllers）
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


app = provide_app(controllers=[BookController, get_book])
```

**说明**：HTTP 路由与 MCP 工具来自同一份函数声明；未加 `MCPTool` 的接口不注册工具。未传 `mcp` 实例时自动创建并共享同一个 `/mcp` 端点。`MCPTool` 必须带括号且位于路由装饰器外层。

**限制**：

- WebSocket 不注册为工具，在其上叠加 `MCPTool` 会产生 `invalid MCP decorator usage` 警告（设计行为）。
- 顶层函数（链式或裸 `@Get`）需显式加入 `provide_app(controllers=[...])`。
- MCP 调用不经过 FastAPI 依赖解析；带参 `use_dep` 不双挂。详见[已知边界](/guide/mcp#已知边界与未解决问题)。

## Tortoise 工具

使用前需安装可选依赖并初始化 Tortoise，见 [Tortoise 工具](/guide/tortoise)。

### Sql

```python
Sql(sql: str, connection_name: str = 'default')
```

执行原生 SQL，返回 `tuple[int, list[dict]]`（影响行数、结果行）。

| 方法                 | 说明                                                         |
| -------------------- | ------------------------------------------------------------ |
| `fill(**kwds)`       | 直接字符串替换占位符，仅用于表名、字段名等结构，返回自身便于链式 |
| `execute(**kwds)`    | 直接执行，业务值按参数化查询绑定                             |
| `__call__(func)`     | 装饰函数/方法，占位符从实参取值（支持 `{dto.id}` 表达式）     |

**说明**：`{...}` 占位符会按数据库方言自动转换，执行时值走参数化绑定，可防注入；`.fill` 是无转义的直接替换，**禁止用于用户输入**，只能用于表名、字段名等结构。

### Select

```python
Select(sql, connection_name='default')
Select.execute(expect: type | None, /, **kwds)   # expect 仅限位置参数
```

返回形态由注解或 `expect` 决定：

| 注解 / `expect`                | 返回值                                    |
| ------------------------------ | ----------------------------------------- |
| 省略、`list`、`list[dict]`     | `list[dict]`                              |
| `T`（`BaseModel` / `Model`）   | `T` 或 `None`，多条取第一条并告警         |
| `list[T]`                      | `list[T]`                                 |

```python
await Select('select * from {table} where id={id}').fill(table='user').execute(
    UserVO, id=1
)
```

### Insert / Update / Delete

用法与 `Sql` 相同，统一返回 `int`（受影响行数），忽略返回注解。

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

**说明**：三者固定返回受影响行数；`Select` 会把结果行映射为注解或 `expect` 指定的模型。

## 下一步

- 回到[快速开始](/guide/)串一遍完整流程
- 查看[依赖注入](/guide/dependency-injection)与[公共依赖](/guide/common-dependency)的使用场景
- 查看 [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- 查看 [Tortoise 工具](/guide/tortoise)：参数化原生 SQL 与安全实践
