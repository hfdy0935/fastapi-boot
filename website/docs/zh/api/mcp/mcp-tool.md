# MCPTool

把 Controller 的 HTTP 路由注册为 MCP 工具的装饰器集合。提供 `endpoint` 与 `route` 两种模式；使用前需安装 `fastapi-boot[mcp]`。快速上手见 [MCP 工具指南](/guide/mcp)。

## 签名

```python
# @classmethod，参数与 FastMCP tool() 关键字参数一一对应
MCPTool.endpoint(
    name: str | None = None,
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

# @classmethod，形参与 endpoint 相同，但没有 run_in_thread / timeout
MCPTool.route(
    name: str | None = None,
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
    auth: AuthCheck | list[AuthCheck] | None = None,
)
```

两者都是 `@classmethod` 装饰器工厂，**所有参数均可按位置或关键字传入**。

## 参数

下表适用于 `MCPTool.endpoint(...)`；`MCPTool.route(...)` 接受除 `run_in_thread`、`timeout` 外的同名参数（`name` 可作为第一个位置参数）：

| 参数            | 类型                                              | 默认值 | 说明                                                                 |
| --------------- | ------------------------------------------------- | ------ | -------------------------------------------------------------------- |
| `name`          | `str \| None`（位置参数）                         | `None` | 工具名；默认取函数名                                                 |
| `version`       | `str \| int \| None`                              | `None` | 工具版本                                                             |
| `title`         | `str \| None`                                     | `None` | 工具标题                                                             |
| `description`   | `str \| None`                                     | `None` | 工具描述；未传时使用函数 docstring                                   |
| `icons`         | `list[mcp_types.Icon] \| None`                    | `None` | 图标                                                                 |
| `tags`          | `set[str] \| None`                                | `None` | 标签                                                                 |
| `output_schema` | `dict \| Ellipsis \| None`                        | `...`  | 输出 Schema；`...` 表示自动生成                                      |
| `annotations`   | `ToolAnnotations \| dict \| None`                 | `None` | MCP 注解                                                             |
| `meta`          | `dict[str, Any] \| None`                          | `None` | 自定义元数据                                                         |
| `app`           | `AppConfig \| dict \| bool \| None`               | `None` | 应用配置                                                             |
| `task`          | `bool \| TaskConfig \| None`                      | `None` | 任务配置                                                             |
| `timeout`       | `float \| None`                                   | `None` | 超时秒数（**仅 `endpoint` 有**；route 模式没有该参数） |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`            | `None` | 鉴权检查                                                             |
| `run_in_thread` | `bool`                                            | `True` | 是否在线程中运行同步函数（**仅 `endpoint` 有**；`route` 直接发 async HTTP 请求，没有该参数） |

## 返回值

两种方法都是路由装饰器，返回**原函数**，并在路由记录上标记注册方式与配置；实际 MCP 注册延迟到 `provide_app` 执行。必须带括号使用，且位于 HTTP 路由装饰器**外层**。

## 示例

```python
from fastapi import Request
from fastapi_boot import Controller, Get, Post, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint('get_book_cnt')
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# endpoint 模式：顶层函数形态一，链式装饰
@MCPTool.endpoint('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# endpoint 模式：顶层函数形态二，裸 @Get
@MCPTool.endpoint()
@Get('/bare')
def bare_top(q: str):
    ...


# route 模式：根据 HTTP 路由的 OpenAPI 生成工具
@Controller('/order')
class OrderController:
    @MCPTool.route()
    @Post('/submit')
    def submit(self, a: str, request: Request, payload: PayloadDTO):
        ...


app, mcp = provide_app(
    controllers=[BookController, get_book, bare_top, OrderController]
)
```

`endpoint` 模式下的三种写法对应的 HTTP 路径分别是 `/book/cnt`、`/mcp1/get`、`/bare`；两种顶层函数都必须显式加入 `provide_app(controllers=[...])`。各形态的完整路径与端点对照见下文[三种声明形态与最终路径](#三种声明形态与最终路径)，快速上手见[顶层函数：链式装饰与裸路由](/guide/mcp#顶层函数链式装饰与裸路由)。

route 模式中，示例的 `PayloadDTO` 请求体字段会展开为工具入参，`request` 由 FastAPI 在内部 HTTP 请求中注入；工具名来自 OpenAPI `operationId`。

## 情况与边界

### 三种声明形态与最终路径

| 形态 | HTTP 路径 | MCP 端点 | 工具名（endpoint 模式） |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | 函数名或 `name` |
| 链式 `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | 函数名 |
| 裸 `@Get('/bare')` 顶层函数 | `/bare` | `/mcp` | 函数名 |
| 子应用 `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | 函数名 |
| 自定义 `app.mcp('/assistant')` | 同上 | `/assistant` | 函数名 |

- endpoint 模式的工具名默认取函数名（**不含** Controller 路径前缀），方法 docstring 会成为工具描述；`description` 缺省时回退到 docstring。
- route 模式的工具名默认来自 OpenAPI `operationId`；不指定时由 FastAPI 生成，建议通过 `operation_id` 固定为稳定名称，或用 `MCPTool.route(name=...)` 覆盖。
- 链式形态的工具名取函数名，HTTP 路径为 Controller 前缀与装饰路径拼接；`.post()` / `.put()` / `.delete()` / `.api_route()` 同理。
- **顶层函数必须显式加入 `provide_app(controllers=[...])`**，启动时才会执行挂载与注册；类方法随 Controller 自动收集。
- **WebSocket 不注册为工具**：在 `@WS()` 方法或 `.websocket(...)` 上叠加 `@MCPTool.endpoint()` / `@MCPTool.route()` 只会在启动时告警 `invalid MCP decorator usage`，WebSocket 路由本身正常，也不影响同类的 HTTP 工具；装饰位置非法（非路由函数等）同样告警且不注册。
- **装饰顺序不能反**：`@MCPTool.endpoint()` / `@MCPTool.route()` 必须在 `@Get()` / `@Post()` 之上，颠倒会触发 `invalid MCP decorator usage` 警告且不注册。
- **route 模式要求路由出现在 OpenAPI 中**（`include_in_schema=True`）。设成 `False` 时该路由不会出现在 OpenAPI 里，对应的 MCP 工具会**静默不注册**（框架限制，无告警）——需要暴露为 MCP 工具的路由不要设 `include_in_schema=False`。
- **route 模式与普通路由一样由 `provide_app(controllers=[...])` 注册**：带 route 工具的 Controller 需列入 `controllers`。
- **route 模式的参数覆盖规则**：显式传的 `name` / `description` / `tags` 等覆盖 OpenAPI 推导值，未传则沿用；`output_schema=None` 显式关闭输出 Schema。
- **依赖（`Depends` / `use_dep`）**：endpoint 模式的 MCP 调用不经过 FastAPI 依赖解析，FastAPI 全局 `dependencies` 也不适用；`use_dep` 会自动双挂 FastMCP `Depends`，直接写在 endpoint 形参上的 `Depends` 需要手动叠加 `fastmcp.dependencies.Depends`。依赖函数形参能否解析由 FastMCP 决定（无参、带默认值或本身是依赖才可解析；带 `Query()` / `Path()` / `Body()` / `Request` 会报错）。route 模式走 FastAPI HTTP 请求，按 HTTP 规则解析。对比表与示例见 [MCP 工具指南：依赖（Depends）在两种模式下的差别](/guide/mcp#依赖depends在两种模式下的差别)。
- route 模式可以读取 `Request` 和请求头，但应把 MCP 端点本身的鉴权放在 `app.mcp(auth=...)` 上；controller 内的 HTTP 鉴权只保护工具执行。当前 FastMCP 默认转发自定义请求头（如 `X-API-Key`），不转发 `Authorization` / `Cookie`。

### 自定义 mcp 实例与端点

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：无需配置。第一个 MCP 工具注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点；同一 app 的工具共享一个实例，没有任何工具时不会创建，`provide_app` 返回的 `mcp` 为 `None`。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建，返回值里的 `mcp` 就是传入的实例；endpoint 与 route 工具都会使用该实例。示例见 [MCP 工具指南：mcp 参数](/guide/mcp#mcp-参数什么时候显式传)。
- `app.mcp()` 只能成功调用一次：FastAPI 在 `/mcp` 路由已存在时抛 `ValueError`。应用里有 `@MCPTool` 接口时 `provide_app` 会惰性创建 `/mcp`，之后调用会报错；没有任何 MCP 工具时 `provide_app` 不创建，`app.mcp()` 第一次成功、第二次报错。自定义实例应在 `provide_app` 之前创建并传入；若没有自定义需求，不要自己调用 `app.mcp()`，需要实例时使用 `provide_app` 返回的 `mcp`。

## 注意

- HTTP 路由与 MCP 工具来自同一份函数声明；未加 `MCPTool` 装饰器的接口不注册工具。
- 两种装饰器都必须带括号使用，且位于 HTTP 路由装饰器**外层**；`MCPTool.endpoint` 第一个位置参数只接受名字字符串——没有原生 `tool(name_or_fn)` 的函数分支。
- 未传 `mcp` 实例时自动创建并共享同一个 `/mcp` 端点；显式传入则直接使用（见[自定义 mcp 实例与端点](#自定义-mcp-实例与端点)）。`provide_app` 返回的 `mcp` 即实际使用的实例。
- 顶层函数（链式或裸 `@Get`）需显式加入 `provide_app(controllers=[...])`。
- 依赖行为与 route 模式参数覆盖规则见上文[情况与边界](#情况与边界)与 [use_dep API](/api/di/use-dep)。
- endpoint 模式的入参应选用工具参数能表达的类型（如标量、Pydantic `BaseModel`）：`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文不存在，不能作为入参；route 模式支持这些 HTTP 上下文。
- 默认任何能访问端点的人都能调用全部工具；公网暴露时用 `app.mcp(auth=...)` 做 MCP 层鉴权，详见 [MCP 工具指南：限制与安全](/guide/mcp#限制与安全)。route 模式下 controller 中的 HTTP 鉴权不等价于 MCP 层鉴权。
