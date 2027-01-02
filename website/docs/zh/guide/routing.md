# 路由与视图

路由通过装饰器声明：`@Get`、`Controller().get()` 等路由装饰器的参数与 FastAPI 的 `app.get` 一致；`Controller(...)` 的初始化参数与 `APIRouter(...)` 一致（另扩展了请求体限制参数）。**三种写法最终都要把函数或类传给 `provide_app(controllers=[...])` 才能挂载到 app**：裸 `@Get` 与类视图由 `provide_app` 直接挂载；链式写法在装饰时先挂到 Controller 实例，再由 `provide_app` 把它包含进 app。

## 可用装饰器

| 装饰器                                                       | 对应 FastAPI 能力               |
| ------------------------------------------------------------ | ------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options` | 对应 HTTP 方法                  |
| `Req` / `Controller().api_route()`                           | 通用路由，用 `methods=[...]` 指定方法 |
| `WS`（`WebSocket` 的别名）/ `Controller().websocket()`       | WebSocket 路由                  |

完整参数见[所有 API](/api/routing/common-parameters)。

### 方式一：模块顶层函数（FBV）

直接装饰**模块顶层**函数，路径不带 Controller 前缀。

```python
from fastapi_boot import Get, provide_app


@Get('/ping')
def ping():
    return 'pong'


app, _ = provide_app(controllers=[ping])
```

### 方式二：挂在 Controller 实例上（链式 FBV）

单个函数接口，通过 Controller 挂载，可携带前缀。

```python
from fastapi_boot import Controller, provide_app


@Controller('/api').get('/ping')
def ping():
    return 'pong'


app, _ = provide_app(controllers=[ping])
```

最终路径是 `/api/ping`。`.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` 与同名装饰器等价；`.api_route(...)`、`.websocket(...)` 也可用。

### 方式三：类视图（CBV，推荐）

前缀写在 `@Controller` 上，方法上的装饰器只关心自己的路径：

```python
from pydantic import BaseModel
from fastapi_boot import Controller, Get, Post, provide_app


class UserDTO(BaseModel):
    name: str


@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto


app, _ = provide_app(controllers=[UserController])
```

- 只有类视图的方法有 `self`，框架自动传入实例；方式一、方式二是普通函数，没有 `self`，无法使用声明在类属性上的 `use_dep` 公共依赖、`use_http_middleware` 按层中间件等能力（函数参数里的原生 `Depends`、app 级中间件不受影响）。类视图方法不写 `self` 也能工作，但拿不到实例状态。
- 路径为 `''`（如 `@Post()`）表示直接使用当前层前缀，即 `POST /user`。
- 方法装饰器只有在类被 `@Controller`（或 `@Prefix` 块）装饰时才会生效。

## 三种视图怎么选

| 是什么 | 使用场景 |
| --- | --- |
| `@Get('/ping')` 装饰模块级函数 | 单个接口，无 Controller 前缀 |
| `@Controller('/api').get('/ping')` | 单个接口，经 Controller 挂载，可带前缀等路由参数 |
| `@Controller('/user')` 装饰类 | 多接口聚合，**推荐默认写法** |

选型建议：

- **一个业务模块一个 `@Controller` 类**，前缀写在类上，方法只关心自己的路径；
- 前两种都是单个接口，区别只在挂载载体：`@Get` 不经 Controller，链式写法可带 Controller 前缀和组级参数；
- 三种写法可混用。

## 通用路由：Req 与 api_route

让一个路径同时响应多个方法时，用 `Req`（或 `api_route`）指定 `methods`：

```python
from fastapi_boot import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

`methods` 未指定时默认 `['GET']`。

## 路由参数

`response_model`、`status_code`、`tags`、`dependencies`、`summary`、`responses`、`deprecated`、`openapi_extra` 等参数直接透传给 FastAPI，写法与原生一致（如 `@Get('/all', response_model=list[str], summary='查询全部用户')`）。完整参数、请求体限制参数（`strict_content_type` / `max_body_size` / `form_limits`，FastAPI 0.169 新增）及其继承与覆盖规则见[路由装饰器通用参数](/api/routing/common-parameters)。

## Prefix：路由分组与隔离

`@Prefix` 在 Controller 内部划分路由块，可以任意层嵌套，前缀按层级拼接：

```python
from fastapi_boot import Controller, Get, Prefix

@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

最终路径是 `/admin/v1/ping`。

`@Prefix` 有两个作用：

1. **加公共前缀**，任意层嵌套；
2. **按层隔离配置**：`use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响。每层是独立的类，内层拿不到外层 Controller 的属性，需要时在内层重新声明。

无参 `@Prefix()` 只隔离配置、不增加路径。完整示例（含 `use_dep` 与类属性注入）见 [Prefix](/api/controller/prefix)。

## WebSocket

`WS` 是 `WebSocket` 路由装饰器的别名，参数只有 `path`、`name`、`dependencies`：

```python
from fastapi import WebSocket
from fastapi_boot import Controller, WS

@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

也可以作为函数视图直接挂到应用上。完整参数与说明见 [WebSocket](/api/routing/websocket)；WebSocket 中间件见[中间件](/guide/middleware#websocket-中间件)；WebSocket 路由不会注册为 MCP 工具。

## 路由顺序与匹配

同一层内按类中方法的声明顺序注册与匹配，静态路径要写在动态路径前面；不同 Controller / `@Prefix` 块按 `provide_app(controllers=[...])` 的列表顺序注册，路径可能重叠时把更具体的放前面；避免在不同视图里重复声明相同的 `url + method`。完整规则与示例见[路由装饰器通用参数](/api/routing/common-parameters#路由顺序与匹配)。

## 组装

所有视图最后都要交给 `provide_app`：

```python
from fastapi_boot import provide_app

app, _ = provide_app(controllers=[ping, UserController, ChatController])
```

返回 `(app, mcp)`：`app` 是标准 `FastAPI`，可继续调用 `add_middleware`、`mount`、`add_exception_handler`、`include_router` 等；`mcp` 是应用实际使用的 FastMCP 实例（没有 MCP 工具时为 `None`）。

## 常见错误清单

| 现象 | 原因与处理 |
| ---- | ---------- |
| 路由 404，但代码看起来没问题 | 忘了把视图放进 `provide_app(controllers=...)` |
| 类内裸 `@Get` 不生效 | 类必须用 `@Controller` 装饰（或位于其 `@Prefix` 块内）并传给 `provide_app`；嵌套在其他函数内的函数不会被挂载 |
| 链式函数报 `self` 缺失（422） | `self` 只属于类视图；链式/裸函数不要声明 `self` |
| 嵌套类里的接口不生效 | 嵌套类必须用 `@Prefix` 装饰，且外层类被 `@Controller` 装饰 |
| 构造 Controller 报 `prefix must not end with '/'` | 去掉 `prefix` 结尾的 `/`；见 [Prefix](/api/controller/prefix) |
| 静态路径返回了动态参数值 | 注册顺序问题，把静态路由移到 `/{param}` 之前 |
| 类属性拿不到注入值 | 属性写了默认值/赋值（仅写注解才会注入），或依赖未注册 |

## 最佳实践

1. 一个业务模块一个 `@Controller`；需要按层声明依赖/中间件时用嵌套 `@Prefix`。
2. 优先类视图；需要暴露为 MCP 工具的接口在路由装饰器外叠加 `@MCPTool.endpoint()` 或 `@MCPTool.route()`（见 [MCP 工具](/guide/mcp)）。
3. 静态路径声明在动态路径之前；避免重复的 `url + method`。
4. 路由级限制放在最贴近的 Controller 上统一配置，个别接口再覆盖。

## 下一步

- [依赖注入](/guide/dependency-injection)：把 Service 注入到 Controller
- [公共依赖](/guide/common-dependency)：用 `use_dep` 抽取本层重复依赖
- [中间件](/guide/middleware)：给路由加 HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [所有 API](/api/routing/common-parameters)：完整参数参考
