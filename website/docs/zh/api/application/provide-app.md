# provide_app

创建并组装 `FastAPI` 实例，是所有视图与 MCP 工具的统一挂载入口。

## 签名

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> tuple[FastAPI, FastMCP | None]
```

## 参数

| 参数          | 类型              | 默认值 | 说明                                                                                    |
| ------------- | ----------------- | ------ | --------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None` | `None` | 已有的 `FastAPI` 实例；不传则新建。传入时只做路由/中间件/工具挂载                       |
| `controllers` | `list[Any]`       | `[]`   | 控制器类、顶层函数视图的列表；未传入的视图不会被挂载（`None` 等同空列表）                |
| `mcp`         | `FastMCP \| None` | `None` | 已有的 `FastMCP` 实例（通常由 `app.mcp()` 创建）；不传则在注册首个 MCP 工具时惰性创建 |

## 返回值

`(app, mcp)` 二元组：

- `app`：标准的 `fastapi.FastAPI` 实例；
- `mcp`：实际使用的 `FastMCP` 实例——显式传入的实例原样返回；未传入且有 MCP 工具时为惰性创建的实例；没有任何 MCP 工具时为 `None`。

## 示例

```python
from fastapi import FastAPI
from fastapi_boot import provide_app

# 直接新建
app, _ = provide_app(controllers=[UserController])

# 或传入已配好 lifespan / 异常处理器的实例
app, _ = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

混用原生路由的完整示例见[快速开始](/guide/)。

### MCP 工具

```python
from fastapi import FastAPI
from fastapi_boot import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool.endpoint()  # 装饰顺序：MCPTool 在外层
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# 不传 mcp：首个 MCP 工具注册时自动创建，默认端点 /mcp，返回的 mcp 即该实例
app, mcp = provide_app(controllers=[BookController])

# 显式传入自定义路径的 FastMCP 实例
app = FastAPI()
mcp = app.mcp('/assistant')
app, mcp = provide_app(app=app, controllers=[BookController], mcp=mcp)
```

完整用法见 [MCP 工具](/guide/mcp)。

### 链式 Controller 函数与多应用复用

```python
from fastapi_boot import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# 链式 Controller 函数同样需要列入 controllers
app1, _ = provide_app(controllers=[top_level_fbv2])

# 同一个 Controller 或顶层函数可以分别挂载到多个应用
app2, _ = provide_app(controllers=[top_level_fbv2])
```

## 注意

- `controllers` 是显式传入的，不是自动扫描；传入的类/函数必须已被导入，否则不会挂载。装饰器只记录声明，`provide_app` 按 `controllers` 依次挂载路由、`use_dep`、中间件与 MCP 工具。
- 未显式传 `mcp` 时，同一应用内的多个 MCP 工具共享同一个自动创建的 FastMCP 实例与 `/mcp` 端点。**只有存在 `@MCPTool` 装饰的接口时**，框架才会在 `provide_app` 内惰性调用 `app.mcp()` 创建该实例；之后不要再对同一应用调用 `app.mcp()`——FastAPI 会因 `/mcp` 路由已存在而抛 `ValueError`，请使用 `provide_app` 返回的 `mcp`。自定义实例请在 `provide_app` 之前创建并通过 `mcp=` 传入。
- `@MCPTool.route()` 工具所属的 Controller 需列入 `controllers`，与普通路由的注册方式一致。
- 同一个 Controller 类或顶层函数可以传给多个 app，路由会分别挂载。
- 链式 `@Controller(...).get(...)` 装饰的函数也必须列入 `controllers`，否则所属 `Controller` 不会被 include。
- `provide_app` 不会替换传入的 `app`，也不会改动其已有的 lifespan、异常处理器、CORS 等配置，只追加路由/中间件/工具挂载。
- `@MCPTool.endpoint()` / `@MCPTool.route()` 与路由装饰器同时使用时，`MCPTool` 必须在外层（内层先记录路由）。
