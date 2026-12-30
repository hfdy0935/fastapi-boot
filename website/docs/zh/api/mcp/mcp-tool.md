# MCPTool

装饰器工厂，把 Controller 的 HTTP 路由注册为 MCP 工具。使用前需安装 `fastapi-boot[mcp]`。快速上手见 [MCP 工具指南](/guide/mcp)。

## 签名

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

其余参数与 FastMCP `tool()` 关键字参数一一对应。

## 参数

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
| `timeout`       | `float \| None`                                   | `None` | 超时秒数                                                             |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`            | `None` | 鉴权检查                                                             |
| `run_in_thread` | `bool`                                            | `True` | 是否在线程中运行同步函数                                             |

## 返回值

路由装饰器，返回**原函数**，并在路由记录上标记 `is_mcp_tool`；MCP 注册延迟到 `provide_app` 执行。必须带括号使用，且位于 HTTP 路由装饰器**外层**。

## 示例

```python
from fastapi_boot.core import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# 顶层函数形态一：链式装饰，HTTP 路径 = Controller 前缀 + .get 路径
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# 顶层函数形态二：裸 @Get，无 Controller 前缀，路径即装饰器参数
@MCPTool()
@Get('/bare')
def bare_top(q: str):
    ...


app = provide_app(controllers=[BookController, get_book, bare_top])
```

三种写法对应的 HTTP 路径分别是 `/book/cnt`、`/mcp1/get`、`/bare`；两种顶层函数都必须显式加入 `provide_app(controllers=[...])`。各形态的完整路径与端点对照见下文[三种声明形态与最终路径](#三种声明形态与最终路径)，快速上手见[顶层函数：链式装饰与裸路由](/guide/mcp#顶层函数链式装饰与裸路由)。

## 实现原理

- 装饰器在路由记录 `EndpointRouteRecord` 上标记 `is_mcp_tool` 并保存 `mcp_tool_params`，返回原函数；类方法在 Controller 被解析时收集带标记的记录，链式单路由与顶层函数在装饰时登记，实际注册统一延迟到 `provide_app` 执行。
- `provide_app` 的 `mcp` 为 `None` 时，在首个工具注册时才惰性调用 `app.mcp()` 创建 FastMCP 实例并默认挂载 `/mcp`；同一 app 的工具共享该实例，没有任何工具时不会创建。显式传入 `mcp` 时直接使用该实例，不再自动创建。
- MCP 调用**不经过 FastAPI 依赖解析**——这是 FastAPI 官方集成的固有边界（[官方文档](https://fastapi.tiangolo.com/tutorial/mcp/)明确：全局 dependencies 也不适用于 MCP 工具）。
- 注册到 FastMCP 前，框架会适配 endpoint 签名：对 `Annotated` 中的 FastAPI `Depends`，若依赖函数无参数，则追加 FastMCP `Depends`，实现**无参 `use_dep` 双挂**；带参依赖无法双挂，退化为普通工具入参。详见下文[use_dep 依赖在 MCP 侧的行为](#use_dep-依赖在-mcp-侧的行为)。

## 情况与边界

### 三种声明形态与最终路径

| 形态 | HTTP 路径 | MCP 端点 | 工具名 |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | 函数名或 `name` |
| 链式 `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | 函数名 |
| 裸 `@Get('/bare')` 顶层函数 | `/bare` | `/mcp` | 函数名 |
| 子应用 `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | 函数名 |
| 自定义 `app.mcp('/assistant')` | 同上 | `/assistant` | 函数名 |

- 工具名默认取函数名（**不含** Controller 路径前缀），方法 docstring 会成为工具描述；`description` 缺省时回退到 docstring。
- 链式形态的工具名取函数名，HTTP 路径为 Controller 前缀与装饰路径拼接；`.post()` / `.put()` / `.delete()` / `.api_route()` 同理。
- **顶层函数必须显式加入 `provide_app(controllers=[...])`**，启动时才会执行挂载与注册；类方法随 Controller 自动收集。
- **WebSocket 不注册为工具**：在 `@WS()` 方法或 `.websocket(...)` 上叠加 `@MCPTool()` 只会在启动时告警 `invalid MCP decorator usage`，WebSocket 路由本身正常，也不影响同类的 HTTP 工具；装饰位置非法（非路由函数等）同样告警且不注册。
- **装饰顺序不能反**：`@MCPTool()` 必须在 `@Get()` / `@Post()` 之上，颠倒会触发 `invalid MCP decorator usage` 警告且不注册。

### use_dep 依赖在 MCP 侧的行为

MCP 调用**不经过 FastAPI 依赖解析**——这是 FastAPI 官方集成的固有边界（[官方文档](https://fastapi.tiangolo.com/tutorial/mcp/)明确：全局 dependencies 也不适用于 MCP 工具）。

**无参依赖**会在 FastAPI 与 FastMCP 两侧双挂，MCP 调用时执行，结果注入 `self.config`，且不出现在工具入参中：

```python
def get_default_config() -> dict:
    return {'a': 1}


@Controller('/book')
class BookController:
    config = use_dep(get_default_config)

    @MCPTool()
    @Get('/cnt')
    async def get_cnt(self):
        return self.config
```

**带参依赖**（`Path()` / `Query()` / `Request` 等）无法双挂：MCP 直调时依赖函数不执行，对应参数退化为客户端传入的普通工具入参：

```python
def ensure_book_exists(name: Annotated[str, Path()]) -> str:
    if not book_service.exist_book(name):
        raise HTTPException(status_code=404, detail='Book Not Found')
    return name


@Controller('/book')
class BookController:
    book_name = use_dep(ensure_book_exists)

    @MCPTool()
    @Get('/{name}')
    async def get_book(self):
        return self.book_service.get_book(self.book_name)
```

| 场景 | HTTP | MCP |
| --- | --- | --- |
| 书名不存在 | 依赖抛 `404` | 依赖不执行，不做校验 |
| 参数来源 | 路径 `/book/{name}` | 工具入参，由客户端传入 |
| 鉴权 / `Request` | 正常解析 | 不生效，等于裸调用 |

`use_dep` 的声明、隔离与双挂规则见 [use_dep API](/api/di/use-dep) 和 [公共依赖指南](/guide/common-dependency)。

### 错误遮蔽

FastMCP 默认遮蔽工具异常详情，客户端通常只看到 `Error calling tool '<name>'`，完整堆栈在服务端日志。需要把业务错误返回给客户端时，在工具函数内捕获并返回结构化结果。

### 自定义 mcp 实例与端点

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：无需配置。第一个 `@MCPTool()` 注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点，同一 app 的工具共享一个实例；没有任何工具时不会创建。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建；示例见 [MCP 工具指南：mcp 参数](/guide/mcp#mcp-参数什么时候显式传)。

## 注意

- HTTP 路由与 MCP 工具来自同一份函数声明；未加 `MCPTool` 的接口不注册工具。
- 必须带括号使用，且位于 HTTP 路由装饰器**外层**；MCPTool 是装饰器工厂，第一个位置参数只接受名字字符串——没有原生 `tool(name_or_fn)` 的函数分支。
- 未传 `mcp` 实例时自动创建并共享同一个 `/mcp` 端点；显式传入则直接使用（见[自定义 mcp 实例与端点](#自定义-mcp-实例与端点)）。
- 顶层函数（链式或裸 `@Get`）需显式加入 `provide_app(controllers=[...])`。
- MCP 调用不经过 FastAPI 依赖解析；带参 `use_dep` 不双挂。详见[use_dep 依赖在 MCP 侧的行为](#use_dep-依赖在-mcp-侧的行为)与 [use_dep API](/api/di/use-dep)。
- 入参只放客户端可提供的标量或 Pydantic 模型：`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文在 MCP 调用中不存在。
- 默认任何能访问端点的人都能调用全部工具，且全局 `dependencies` 不生效；公网暴露时用 `app.mcp(auth=...)` 做鉴权，详见 [MCP 工具指南：限制与安全](/guide/mcp#限制与安全)。
