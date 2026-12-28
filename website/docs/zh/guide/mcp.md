# MCP 工具

`@MCPTool()` 装饰器可以把普通 Controller 上的 HTTP 接口**按需同时注册为 [MCP](https://modelcontextprotocol.io/) 工具**，底层使用 FastAPI 官方集成的 FastMCP（与 `app.mcp()` 同源），无需把函数再抄一遍。没有加 `@MCPTool()` 的接口仍然只作为普通 HTTP 路由存在。

> 本章描述的能力基于 FastAPI `0.169.1` + `fastmcp>=4.2.11` 实测。

## 安装

MCP 能力是可选依赖：

```bash
pip install "fastapi-boot[mcp]"
```

会安装 `fastmcp>=4.2.11`。未安装时导入 `MCPTool` 会因缺少 `fastmcp` 失败。

## 基本用法：类视图

在普通 `@Controller` 的方法上，把 `@MCPTool()` 叠在 HTTP 装饰器**外层**即可：

```python
from fastapi_boot.core import Controller, Get, MCPTool, Post, provide_app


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

上例中只有 `get_all_books` 会注册为 MCP 工具，`add_book`、`get_book_cnt` 仍是普通 HTTP 接口。

> **装饰器顺序不能反**：`@MCPTool()` 必须位于 `@Get()` / `@Post()` 等路由装饰器之上（外层）。MCPTool 依赖路由装饰器先写入的路由记录，顺序颠倒会触发 `invalid MCP decorator usage` 警告且不会注册工具。

`provide_app` 未传 `mcp` 参数时，会在注册工具时惰性调用 `app.mcp()` 创建 FastMCP 实例（FastAPI 内置），不需要额外初始化。

要点：

- **工具名默认就是方法名**（如 `get_all_books`），**不含** Controller 的路径前缀；MCP 客户端按工具名调用。
- 工具入参的 JSON Schema 由方法签名自动生成；`self` 不会暴露，Pydantic 模型参数会作为一个对象参数出现。
- 方法的 docstring 会成为工具描述，FastMCP 据此告诉客户端工具用途——**请务必写清楚 docstring**。
- `@Prefix` 嵌套块内的方法同样可以注册（在深层嵌套类里叠加 `@MCPTool()` 即可）。
- 根应用的 MCP 端点默认为 `/mcp`；若应用通过 `app.mount('/app1', ...)` 挂为子应用，则端点为 `/app1/mcp`（子应用有自己的 `app.mcp()` 实例）。
- 同一个应用内的多个 `@MCPTool()` **共享同一个 FastMCP 实例与同一个 MCP 端点**，不会重复注册 `/mcp` 路由。

## 自定义工具名与参数

`MCPTool` 的第一个位置参数是**工具名**（`name`），其余参数与 FastMCP `tool()` 的关键字参数一一对应：

```python
@MCPTool('获取所有图书', description='返回全部图书列表', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

不传位置参数时工具名取函数名；`name` 也可以用关键字传入。支持的参数：

| 参数              | 说明                                                                 |
| ----------------- | -------------------------------------------------------------------- |
| `name`            | 工具名（第一个位置参数，默认取函数名；支持中文等非标识符名称）        |
| `version`         | 工具版本号                                                           |
| `title`           | 工具展示标题                                                         |
| `description`     | 工具描述；不传时回退到函数 docstring                                 |
| `icons`           | 图标列表（`mcp_types.Icon`）                                         |
| `tags`            | 工具标签集合                                                         |
| `output_schema`   | 自定义输出 Schema；默认由返回注解自动生成                             |
| `annotations`     | 工具注解（只读/幂等等 `ToolAnnotations`）                             |
| `meta`            | 附加元数据字典                                                       |
| `app`             | 工具级应用配置（`AppConfig`）                                        |
| `task`            | 异步任务配置（`bool` 或 `TaskConfig`）                               |
| `timeout`         | 工具执行超时（秒）                                                   |
| `auth`            | 工具级鉴权检查（`AuthCheck` 或其列表）                               |
| `run_in_thread`   | 同步函数是否在线程中执行，默认 `True`                                 |

> 与 FastMCP 原生 `tool(name_or_fn, ...)` 不同：MCPTool 是"先初始化、后装饰函数"的装饰器工厂，**函数不会从位置参数传入**，因此这里没有 `name_or_fn` 的函数分支，第一个参数固定为工具名。
>
> 必须写成带括号的 `@MCPTool()`。裸 `@MCPTool` 会把被装饰函数误当作 `name` 传入构造函数，且不会触发注册。

## 顶层函数：链式装饰与裸路由

除类方法外，模块顶层函数也可以注册为工具，有两种常见写法：

```python
# 写法一：在 Controller 实例上链式声明 HTTP 方法
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


# 写法二：直接使用裸 @Get/@Post 等装饰器
@MCPTool(description='裸顶层 GET')
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- 工具名取**函数名**（上例为 `get_book` / `bare_top`），不是路径。
- HTTP 路径为 Controller 前缀与装饰路径拼接的结果；裸 `@Get('/bare')` 则直接挂在根路径下。
- `.post(...)`、`.put(...)`、`.delete(...)`、`.api_route(...)` 等链式写法同样可用。
- **顶层函数必须显式加入 `provide_app(controllers=[...])` 列表**，框架才会在启动时执行其路由挂载与 MCP 注册任务（类方法随 Controller 类自动收集，无需额外处理）：

```python
app = provide_app(controllers=[BookController, get_book, bare_top])
```

## 最终路径与端点（实测）

| 形态                                            | HTTP 路径                         | MCP 端点                | 工具名          |
| ----------------------------------------------- | --------------------------------- | ----------------------- | --------------- |
| `@Controller('/book')` 类 + `@MCPTool()` + `@Get('/cnt')` | `/book/cnt` | `/mcp`                  | 函数名或 `name` |
| `@Controller('/mcp1').get('/get')` 链式函数       | `/mcp1/get`                       | `/mcp`                  | 函数名          |
| 裸 `@Get('/bare')` 顶层函数                     | `/bare`                           | `/mcp`                  | 函数名          |
| 子应用 `app.mount('/app1', app)`                | `/app1/book/cnt`                  | `/app1/mcp`             | 函数名          |
| 自定义 `mcp = app.mcp('/assistant')`            | 同上                              | `/assistant`（自定义） | 函数名          |

> 多段 `Controller` 前缀的路径限制与普通 `Controller` 相同，见[路由拼接边界](/guide/routing#路径拼接规则与实测边界)。MCP 工具名不包含前缀，因此不受该问题影响。

## 它是怎么工作的

`@MCPTool()` 在装饰时读取 HTTP 装饰器写入的路由记录，把工具参数保存在该记录上：类方法延迟到 Controller 类挂载时统一适配注册，顶层/链式函数则登记为启动任务。`provide_app` 启动时，框架通过 `app.mcp()` 取得（或惰性创建）FastMCP 实例，把每个被标记的函数适配后调用 `mcp.tool(**params)(fn)` 注册。适配层会重写函数签名：解码 `use_dep` 注入参数名，并为无参 `Depends` 追加 FastMCP 侧的 `Depends`，使 HTTP 与 MCP 两侧都能解析依赖。

HTTP 与 MCP 是两个运行时，各自解析自己的依赖系统；对无参 `use_dep`，框架会让同一个依赖在两边都生效（即下文的“双挂”），带参依赖则无法在 MCP 侧解析。

## 传入自定义 FastMCP 实例

需要与原生 FastMCP 工具（resources、prompts、自定义鉴权）共存时，先用 `app.mcp()` 拿到实例，再传给 `provide_app`：

```python
from fastapi import FastAPI
from fastapi_boot.core import MCPTool, provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


app = provide_app(
    app=app,
    controllers=[BookController],
    mcp=mcp,
)
```

`@MCPTool()` 注册的工具和 `@mcp.tool` 注册的原生工具会出现在同一个 MCP 端点下。`provide_app` 收到 `mcp` 后不会再自动创建实例。

## use_dep 依赖在 MCP 侧的行为

**MCP 调用不会经过 FastAPI 的依赖解析**——这是 FastAPI 官方 MCP 集成的固有边界，不是本库的缺陷（[官方文档](https://fastapi.tiangolo.com/tutorial/mcp/)明确说明 "FastAPI dependencies, including global dependencies, don't apply to MCP tools"）。框架按依赖函数是否带参数区别处理：

### 无参依赖：双挂后在 MCP 侧执行

对无参数的 `use_dep` 依赖，框架在同一个 `Annotated` 上同时保留 FastAPI `Depends` 并追加 FastMCP `Depends`：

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

MCP 调用该工具时，FastMCP 会执行 `get_default_config()`，结果注入 `self.config`，且该依赖**不会**出现在工具入参中。HTTP 侧行为与[公共依赖](/guide/common-dependency)完全一致。

### 带参依赖：不双挂，退化为普通工具入参

依赖函数带有参数（如 `Path()`、`Query()`、`Request`）时，FastMCP 无法自动获得这些请求对象，框架会跳过双挂。该依赖对应的合成参数会作为**普通工具入参**暴露给 MCP 客户端，MCP 直调时依赖函数不会执行：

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

此时 HTTP 与 MCP 行为存在差异：

| 场景       | HTTP                                            | MCP                                        |
| ---------- | ----------------------------------------------- | ------------------------------------------ |
| 书名不存在 | 依赖抛 `404 Book Not Found`                     | 依赖不执行，不做存在性校验                 |
| 参数来源   | 路径 `/book/{name}`                             | 工具入参（合成参数），由 MCP 客户端传入    |
| 鉴权/UA    | 正常解析 `Request` 等                           | 不生效，等于裸调用                         |

> **官方集成也是同样的边界**：FastAPI 官方文档给出的"同一依赖函数双挂"示例只覆盖**无参依赖**；带参依赖若只写 FastAPI 的 `Depends()`，FastMCP 可能把它暴露成客户端可填的参数。因此涉及鉴权、`Request` 上下文的逻辑，不能假设在 MCP 侧同样生效。

## 错误信息与错误遮蔽

FastMCP 默认开启 `mask_error_details`：工具内抛出的异常（包括 `HTTPException` 的 `detail`）不会原样返回给 MCP 客户端，客户端通常只看到：

```text
Error calling tool 'get_book'
```

完整异常堆栈会打印在服务端日志中。需要把业务错误详情回传给客户端时，应在工具函数内捕获并返回结构化错误信息（或通过 FastMCP 的错误类型），而不是直接依赖异常 message。

## 顶层函数与 WebSocket 的限制

- **WebSocket 不会注册为 MCP 工具**（FastMCP 无法为 `WebSocket` 参数生成 schema）。在 `@WS()` 方法或链式 `.websocket(...)` 上叠加 `@MCPTool()` 时，WebSocket 路由本身仍正常工作，但启动时会收到警告：

  ```text
  invalid MCP decorator usage in <function chat>
  ```

  类中混入 WebSocket 方法不影响同类其他 HTTP 方法注册为工具。这是有意的防护：WebSocket 方法不应进入工具列表。

- **装饰位置非法时**（函数上没有路由记录、记录类型不符，或直接装饰普通函数）同样会收到 `invalid MCP decorator usage in <function ...>` 警告且不注册工具。请确保 `@MCPTool()` 始终叠在 HTTP 路由装饰器外层。

- 顶层函数（链式或裸 `@Get`）**已支持**注册，但必须加入 `provide_app(controllers=[...])`，详见[顶层函数](#顶层函数链式装饰与裸路由)一节。

## 安全与鉴权

**默认情况下，任何能访问 MCP 端点的人都能调用全部工具**，且 FastAPI 全局 `dependencies` 不会作用于 MCP 工具（与官方一致）。公网暴露时务必：

- 使用 `app.mcp(auth=...)` 传入 FastMCP 鉴权提供者（如 OAuth、自定义 token 校验），这是官方推荐的统一保护方式；
- 不要依赖 `use_dep` 里的 HTTP 鉴权来保护 MCP（带参/`Request` 依赖在 MCP 侧不执行）；
- 把有副作用的工具（增删改、支付、发消息）与只读工具分层管理，必要时拆成不同 MCP 实例/端点；
- 部署到公网域名时按 FastAPI 官方说明设置 `FASTAPI_PUBLIC_URL`，让 FastMCP 正确处理 Host 校验。

## 调试与验证

用 FastMCP CLI 直接列出/调用工具，不需要写 MCP 客户端：

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

排查顺序建议：

1. 先看 `/docs` 确认 HTTP 路由与参数正常；
2. `fastmcp list` 确认工具名与 Schema（参数、必填、类型）；
3. 服务端日志查看工具内部异常（客户端错误详情被遮蔽）；
4. 核对依赖是否为**无参**——带参 `use_dep` 不会在 MCP 侧执行；
5. 顶层函数确认已加入 `provide_app(controllers=[...])`。

## 已知边界与未解决问题

1. **带参 `use_dep` 不双挂**：`Request`/`Path`/`Query`/鉴权依赖在 MCP 直调时不执行，退化为客户端入参。这是 FastAPI 与 FastMCP 两套依赖系统的固有差异，官方集成同样存在；需要在 MCP 侧鉴权请使用 `app.mcp(auth=...)`。
2. **WebSocket 不注册为工具**：属于设计约束，会产生告警而非错误。
3. **错误详情被遮蔽**：依赖 FastMCP 的 `mask_error_details`，需要结构化错误请在函数内处理。
4. **MCP 与 HTTP 共享同一份函数**，因此 HTTP 特有的请求上下文（请求头、cookie、上传文件）在 MCP 调用中不存在；设计工具入参时应只依赖可由客户端提供的标量/Pydantic 数据。
5. **工具方法运行在共享的 Controller 实例上**：与 HTTP 侧相同，`self.<use_dep>` 若在异步方法首次 `await` 之后读取，并发工具调用间可能串值；在首个 `await` 前捕获到局部变量，或使用不依赖实例状态的入参。详见[共享实例的并发注意](/guide/common-dependency#共享实例的并发注意)。

## 最佳实践

1. **docstring 即工具说明**：用一句话说明用途，必要时在参数/返回值上写清语义，帮助 AI 正确选择工具；也可用 `description` 显式指定。
2. **入参尽量简单、可序列化**：优先标量、`str`/`int`/`bool` 与 Pydantic 模型；避免 `Request`、`WebSocket`、`UploadFile` 这类 HTTP 专属类型。
3. **读写分离、写操作幂等**：`add_book`/`delete_book` 这类有副作用的工具命名要明确，关键操作考虑幂等键。
4. **复用无参依赖做共享配置**（如固定配置、连接池），鉴权交给 FastMCP `auth`，不要依赖请求级依赖。
5. **工具名稳定**：MCP 客户端按工具名调用，重命名等同于破坏性变更；需要版本化时在 `name`/`version` 参数或路径层显式区分。
6. **一个 Controller 聚焦一个业务域**，配合 `@Prefix` 保持工具集合内聚；工具数量很多时考虑拆分多个 MCP 实例。

## 下一步

- [公共依赖](/guide/common-dependency)：`use_dep` 的声明、隔离与双挂规则
- [子应用](/guide/subapp)：`mount` 组装多个应用时的 MCP 端点路径
- [所有 API](/api/#mcptool)：`MCPTool` 与 `provide_app` 的 `mcp` 参数
- [依赖注入](/guide/dependency-injection)：Service 单例如何在工具方法中使用
