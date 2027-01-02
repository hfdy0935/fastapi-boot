# MCP 工具

`MCPTool` 提供两种方式把 Controller 的 HTTP 路由暴露为 [MCP](https://modelcontextprotocol.io/) 工具，底层都是 FastAPI 官方集成的 FastMCP（与 `app.mcp()` 同源）：

| 方式 | 装饰器 | Schema 来源 | MCP 调用时执行方式 |
| --- | --- | --- | --- |
| endpoint | `@MCPTool.endpoint(...)` | 函数签名 | 直接调用 Python 函数 |
| route | `@MCPTool.route(...)` | 路由的 OpenAPI | 通过内部 HTTP 请求调用 FastAPI 路由 |

未加装饰器的接口仍是普通 HTTP 路由。两种装饰器都必须叠加在 HTTP 路由装饰器**外层**，否则会告警且不注册工具。

> 基于 FastAPI `0.169.1` + `fastmcp>=4.2.11` 实测。

## 安装

```bash
pip install "fastapi-boot[mcp]"
```

`MCPTool` 位于 `fastapi_boot.mcp_utils`；未安装 `fastmcp` 时导入会失败。

## endpoint 模式

```python
from fastapi_boot import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint()
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


app, mcp = provide_app(controllers=[BookController])
```

- MCP 调用直接执行这个 Python 函数，不经过 FastAPI 依赖解析和 HTTP 路由。
- 工具名默认取函数名（**不含** Controller 路径前缀），方法 docstring 成为工具描述。
- 参数与 FastMCP `tool()` 一致，可设置 `name`、`description`、`tags`、`timeout`、`auth` 等，完整列表见 [MCPTool API](/api/mcp/mcp-tool)。

### 自定义工具名与参数

```python
@MCPTool.endpoint('获取所有图书', description='返回全部图书列表', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` 缺省时回退到 docstring。`MCPTool.endpoint` 是装饰器工厂，第一个位置参数只接受名字字符串，没有原生 `tool(name_or_fn)` 的函数分支。

### 顶层函数

```python
@MCPTool.endpoint()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool.endpoint()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

工具名取**函数名**，HTTP 路径为 Controller 前缀与装饰路径拼接（`.post()` / `.put()` / `.delete()` / `.api_route()` 同理）。

## route 模式

```python
from fastapi import HTTPException, Request
from pydantic import BaseModel

from fastapi_boot import Controller, Get
from fastapi_boot.mcp_utils import MCPTool

API_KEY = 'demo-api-key'


class OrderUser(BaseModel):
    name: str
    age: int
    friends: list['OrderUser']


@Controller('/mcp/order', tags=['MCP'])
class OrderController:
    @MCPTool.route()
    @Get('/get', operation_id='order_get')
    def get_order(self, a: str, request: Request, user: OrderUser):
        """通过 OpenAPI 生成的 MCP 工具示例。"""
        if request.headers.get('X-API-Key') != API_KEY:
            raise HTTPException(status_code=401, detail='Invalid X-API-Key')
        return {'a': a, 'user': user}
```

- **工具名默认来自 OpenAPI `operationId`**：示例用 `@Get('/get', operation_id='order_get')` 指定；不指定时由 FastAPI 生成，也可用 `@MCPTool.route(name='...')` 覆盖。`name` 用 `or` 回退，传空字符串 `''` 等同于没传，不会变成空工具名。
- **描述默认来自路由 docstring / summary**，可用 `@MCPTool.route(description='...')` 覆盖。
- **Schema 来自 OpenAPI**：query、path、header 参数与 `requestBody` 字段映射为工具入参；Pydantic 请求体展平为字段（上面的 `user` 变成 `name`、`age`、`friends`）。
- `Request`、`Header` 等 HTTP 上下文由 FastAPI 在内部请求中注入，不作为工具入参。
- 参数与 endpoint 相同，**只少 `run_in_thread` 和 `timeout`**。
- 路由需出现在 OpenAPI（`include_in_schema=True`）；设成 `False` 时工具会**静默不注册**（框架限制，无告警）。

### 请求头与鉴权

route 工具仍在 FastAPI 应用里执行，正常 HTTP 鉴权/依赖注入可用；但此时保护的是**工具执行**，不是 MCP 端点本身。

- 从 `request.headers` 读自定义请求头时，MCP 客户端要在 MCP 请求上携带该头。FastMCP 会转发自定义请求头（如 `X-API-Key`），默认不转发 `Authorization`、`Cookie`。
- 用 FastAPI `Header()` 声明的参数会进入工具 schema，客户端作为工具参数传入，凭据会进入参数/日志。
- 要保护整个 MCP 端点（`initialize`、`tools/list`、`tools/call`），用 `app.mcp(auth=...)` 做 MCP 层鉴权，不要只依赖 controller 里的 HTTP 检查。

示例项目的 `api_showcase` app1 `src/mcp/route_mode.py` 使用了 `use_dep`、`Depends` 与 Pydantic 请求体（`OrderUser`），可查看完整写法。

## `mcp` 参数：什么时候显式传

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：首个 MCP 工具注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点，同一 app 的工具共享该实例；没有任何工具时不会创建，返回的 `mcp` 为 `None`。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建；route 工具也挂到同一个实例上。

> `app.mcp()` 只能成功调用一次：`/mcp` 路由已存在时 FastAPI 会抛 `ValueError`。应用里有 `@MCPTool` 接口时 `provide_app` 会惰性创建 `/mcp`，之后再调 `app.mcp()` 会报错。自定义实例请在 `provide_app` 之前创建并传入；其余情况用 `provide_app` 返回值里的 `mcp`，不要自己再调 `app.mcp()`。

```python
from fastapi import FastAPI
from fastapi_boot import provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


_, mcp = provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## endpoint 与 route 的区别

| | endpoint 模式 | route 模式 |
| --- | --- | --- |
| 工具来源 | 函数签名 | 路由的 OpenAPI |
| 工具入参 | 形参（`Query()` / `Body()` / 普通参数都会进 schema；请求体模型展平为字段） | OpenAPI 参数：query/path/header + 请求体字段（模型会被展平） |
| 请求上下文 | 无 HTTP 上下文（`Request`、`Header`、cookie、`UploadFile` 等会作为普通入参或报错） | `Request` / `Header` 等由 FastAPI 在内部请求中注入 |
| 深层依赖 | 依赖函数的形参需是 FastAPI/可解析形式：无参、带默认值或双写 `Depends`；`Query` / `Path` / `Request` 形参会报错 | 正常 HTTP 依赖解析，无此限制 |
| 工具输出 | 无 `outputSchema` | `response_model` 生成的 `outputSchema` |
| 执行方式 | 直接调用 Python 函数 | 内部 HTTP 请求到同一个 FastAPI 应用 |
| 工具名 | 函数名或 `name` | OpenAPI `operationId`（可取 `operation_id` 指定，或 `name` 覆盖） |
| FastMCP 工具参数 | 支持 `name`、`tags`、`description`、`timeout` 等 | 同样支持，只少 `run_in_thread` 与 `timeout` |

### 依赖（`Depends`）在两种模式下的差别

**endpoint 模式**：MCP 调用不经过 FastAPI 的依赖解析流程，依赖由 FastMCP 解析。

- `use_dep` 声明的依赖会由框架自动追加 FastMCP `Depends`，无需额外处理。
- 写在 endpoint 形参上的 FastAPI `Depends` **不会**被自动转为 FastMCP 依赖；需要在同一形参上同时声明 `fastmcp.dependencies.Depends`，否则该形参会作为普通入参处理。
- 依赖函数的形参必须能被 MCP 侧解析：无形参、带默认值（FastMCP 用默认值执行），或形参本身通过双写 `Depends` 声明依赖。没有默认值且无法被 FastMCP 解析的形参（如带 `Query()`、`Path()`、`Body()` 或 `Request` 注解、且没有默认值的形参）会让 MCP 调用报错。
- `use_dep` 依赖函数的形参不会进入工具入参，客户端无法传入。

```python
@Controller('/mcp')
class MCPController:
    # use_dep：框架自动追加 fastmcp 的 Depends
    offset = use_dep(get_offset)

    @MCPTool.endpoint()
    @Get('/endpoint')
    def endpoint_mode(self, a: int):
        return {'a': a, 'offset': self.offset}

    # 形参上的 FastAPI Depends：需同时声明 fastmcp 的 Depends
    @MCPTool.endpoint()
    @Get('/both')
    def both(self, x: Annotated[int, Depends(fn), MCPDepends(fn)]):
        ...
```

**route 模式**：MCP 调用内部经由 FastAPI HTTP 请求，依赖由 FastAPI 按正常 HTTP 规则解析。

- `use_dep` 与 `Depends` 都按 FastAPI 的依赖解析规则执行，无需声明 FastMCP `Depends`。
- 依赖参数由 OpenAPI 描述，按需进入工具入参（如 `step: int = 2` 映射为可选入参）；`Request`、`Header` 等 HTTP 上下文由 FastAPI 注入，不进入工具入参。
- 依赖函数形参的解析不受前面 endpoint 模式的限制（`Query()`、`Path()`、`Body()`、`Request` 等都可正常解析）。

`use_dep` 的声明与隔离规则见 [use_dep API](/api/di/use-dep)。

## 限制与安全

- **endpoint 模式的入参应选用工具参数能表达的类型**（如标量、Pydantic `BaseModel` 等由 FastMCP 支持的数据模型）；`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文在 MCP 调用中不存在，不能作为入参类型。
- **route 模式支持 HTTP 上下文，但 MCP 端点默认公开**：`tools/list` 和工具执行都受 `app.mcp(auth=...)` 保护，controller 内的 HTTP 鉴权不能替代它。
- 默认任何能访问 MCP 端点的人都能调用全部工具；有副作用的工具（增删改、支付、发消息）与只读工具应分层；公网域名部署时设置 `FASTAPI_PUBLIC_URL`。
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
- [MCPTool API](/api/mcp/mcp-tool)：完整参数表与行为边界
- [依赖注入](/guide/dependency-injection)：在工具方法中使用 Service 单例
