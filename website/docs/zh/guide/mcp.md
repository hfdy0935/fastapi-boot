# MCP 工具

`@MCPTool()` 把指定的 HTTP 接口同时注册为 [MCP](https://modelcontextprotocol.io/) 工具，底层是 FastAPI 官方集成的 FastMCP（与 `app.mcp()` 同源），无需复制函数；未加装饰器的接口仍是普通 HTTP 路由。

> 基于 FastAPI `0.169.1` + `fastmcp>=4.2.11` 实测。

## 安装

```bash
pip install "fastapi-boot[mcp]"
```

`MCPTool` 位于 `fastapi_boot.mcp_utils`；未安装 `fastmcp` 时导入会失败。

## 基本用法

在 `@Controller` 方法上，把 `@MCPTool()` 叠在 HTTP 装饰器**外层**：

```python
from fastapi_boot.core import Controller, Get, Post, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @Post()
    async def add_book(self, book: BookDTO):
        ...

    @Get('/cnt')
    async def get_book_cnt(self):
        ...

    @MCPTool()
    @Get('/all')
    async def get_all_books(self):
        ...


app = provide_app(controllers=[BookController])
```

只有被装饰的方法会注册为工具。**装饰顺序不能反**：`@MCPTool()` 必须在 `@Get()` / `@Post()` 之上，颠倒会触发 `invalid MCP decorator usage` 警告且不注册。

工具名默认取方法名（**不含** Controller 路径前缀），方法 docstring 会成为工具描述。

### `mcp` 参数：什么时候显式传

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：无需配置。第一个 `@MCPTool()` 注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点，同一 app 的工具共享一个实例；没有任何工具时不会创建。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建：

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app
from fastapi_boot.mcp_utils import MCPTool

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## 自定义工具名与参数

第一个位置参数是工具名，其余参数与 FastMCP `tool()` 一致，完整列表见 [MCPTool API](/api/mcp/mcp-tool)：

```python
@MCPTool('获取所有图书', description='返回全部图书列表', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` 缺省时回退到 docstring。MCPTool 是装饰器工厂，第一个参数只接受名字字符串——没有原生 `tool(name_or_fn)` 的函数分支。

## 顶层函数：链式装饰与裸路由

```python
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- 工具名取**函数名**，HTTP 路径为 Controller 前缀与装饰路径拼接；`.post()` / `.put()` / `.delete()` / `.api_route()` 同理。
- **顶层函数必须显式加入 `provide_app(controllers=[...])`**，启动时才会执行挂载与注册；类方法随 Controller 自动收集。

## 最终路径与端点（实测）

不同声明形态的 HTTP 路径、MCP 端点与工具名对照表见 [MCPTool API：三种声明形态与最终路径](/api/mcp/mcp-tool#三种声明形态与最终路径)。

## use_dep 依赖在 MCP 侧的行为

MCP 调用不经过 FastAPI 依赖解析：无参依赖会在 FastAPI 与 FastMCP 两侧双挂，带参依赖不双挂、退化为普通工具入参。完整说明、示例与对照表见 [MCPTool API：use_dep 依赖在 MCP 侧的行为](/api/mcp/mcp-tool#use_dep-依赖在-mcp-侧的行为)；`use_dep` 的声明与隔离规则见 [use_dep API](/api/di/use-dep)。

## 错误遮蔽

FastMCP 默认遮蔽工具异常详情，客户端通常只看到 `Error calling tool '<name>'`，完整堆栈在服务端日志。需要把业务错误返回给客户端时，在工具函数内捕获并返回结构化结果；详见 [MCPTool API：错误遮蔽](/api/mcp/mcp-tool#错误遮蔽)。

## 限制与安全

- **入参只放客户端可提供的标量或 Pydantic 模型**：`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文在 MCP 调用中不存在。
- **默认任何能访问端点的人都能调用全部工具**，且全局 `dependencies` 不生效。公网暴露时用 `app.mcp(auth=...)` 做鉴权，不要依赖 `use_dep` 中的 HTTP 鉴权；有副作用的工具（增删改、支付、发消息）与只读工具分层；公网域名部署时设置 `FASTAPI_PUBLIC_URL`。
- WebSocket 路由不注册为工具、装饰顺序与非法位置等行为边界见 [MCPTool API：情况与边界](/api/mcp/mcp-tool#情况与边界)。

## 调试与验证

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

排查顺序：

1. `/docs` 确认 HTTP 路由与参数正常；
2. `fastmcp list` 确认工具名与 Schema；
3. 服务端日志查看工具内部异常（客户端详情被遮蔽）。

## 下一步

- [公共依赖](/guide/common-dependency)：`use_dep` 的声明、隔离与双挂规则
- [子应用](/guide/subapp)：`mount` 组装多个应用时的 MCP 端点路径
- [MCPTool API](/api/mcp/mcp-tool)：完整参数表、实现原理与行为边界
- [依赖注入](/guide/dependency-injection)：在工具方法中使用 Service 单例
