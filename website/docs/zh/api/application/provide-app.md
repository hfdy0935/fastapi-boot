# provide_app

创建并组装 `FastAPI` 实例，是所有视图与 MCP 工具的统一挂载入口。

## 签名

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

## 参数

| 参数          | 类型              | 默认值 | 说明                                                                                    |
| ------------- | ----------------- | ------ | --------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None` | `None` | 已有的 `FastAPI` 实例；不传则新建。传入时只做路由/中间件/工具挂载                       |
| `controllers` | `list[Any]`       | `[]`   | 控制器类、顶层函数视图的列表；未传入的视图不会被挂载                                    |
| `mcp`         | `FastMCP \| None` | `None` | 已有的 `FastMCP` 实例（通常由 `app.mcp()` 创建）；不传则在注册首个 `MCPTool` 时惰性创建 |

## 返回值

标准的 `fastapi.FastAPI` 实例。

## 示例

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# 直接新建
app = provide_app(controllers=[UserController])

# 或传入已配好 lifespan / 异常处理器的实例
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

传入已有 `app` 时只追加挂载 fastapi-boot 视图，不会替换实例；原生 `@app.get`、`APIRouter`、`add_middleware`、异常处理器、lifespan 等仍可继续使用。完整混用示例见[快速开始](/guide/)。

### MCP 工具

```python
from fastapi import FastAPI
from fastapi_boot.core import Controller, Get, provide_app
from fastapi_boot.mcp_utils import MCPTool


@Controller('/book')
class BookController:
    @MCPTool()  # 装饰顺序：MCPTool 在外层
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# 不传 mcp：首个 MCPTool 注册时自动创建，默认端点 /mcp
app = provide_app(controllers=[BookController])

# 显式传入自定义路径的 FastMCP 实例
app = FastAPI()
mcp = app.mcp('/assistant')
provide_app(app=app, controllers=[BookController], mcp=mcp)
```

完整用法见 [MCP 工具](/guide/mcp)。

### 链式 Controller 函数与多应用复用

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# 链式 Controller 函数同样需要列入 controllers
app1 = provide_app(controllers=[top_level_fbv2])

# 同一个 Controller 或顶层函数可以分别挂载到多个应用
app2 = provide_app(controllers=[top_level_fbv2])
```

## 实现原理

- **先收集声明**：装饰阶段不直接操作 `FastAPI` 实例，只记录配置并登记任务：
  - `@Controller(...)` 装饰类时，解析类及嵌套 `@Prefix` 中的路由记录，创建控制器实例并登记 `include_router` 任务；
  - 顶层函数上的 `@Get` 等装饰器登记 `mount_to(app)` 任务；
  - 链式 `@Controller(...).get(...)` 装饰函数时，先把路由记录挂到该 `Controller` 上，再为该函数登记 `include_router` 任务；
  - `@MCPTool()` 只标记路由记录并登记 MCP 注册任务。
- **再由 `provide_app` 统一挂载**：`app` 不传时新建标准 `FastAPI()`；传入时只在其上追加挂载，不替换实例。随后遍历 `controllers`，按对象 id 触发对应任务，一次性完成路由、`use_dep` 依赖/中间件与 MCP 工具的挂载。类视图会被实例化并包装依赖与中间件；顶层函数直接挂到 app；链式 `Controller` 函数通过所属 `Controller` 的 `include_router` 挂载。未列入 `controllers` 的视图不会触发。
- **MCP 惰性创建**：MCP 注册任务执行时，若未显式传入 `mcp`，才调用 `app.mcp()` 创建默认 `/mcp` 端点的 FastMCP 实例；同一应用内后续工具复用该实例，没有 `@MCPTool` 时不会创建。显式传入的 `mcp` 原样使用，不再自动创建。
- **多应用复用**：任务按控制器/函数对象登记，同一个 Controller 类或顶层函数传给多个 `provide_app` 时会分别挂载到各应用。

## 注意

- `controllers` 是显式传入的，不是自动扫描；传入的类/函数必须已被导入，否则不会挂载。
- 未显式传 `mcp` 时，同一应用内的多个 `MCPTool` 共享同一个自动创建的 FastMCP 实例与 `/mcp` 端点。
- 同一个 Controller 类或顶层函数可以传给多个 app，路由会分别挂载。
- 链式 `@Controller(...).get(...)` 装饰的函数也必须列入 `controllers`，否则所属 `Controller` 不会被 include。
- `provide_app` 不会替换传入的 `app`，也不会改动其已有的 lifespan、异常处理器、CORS 等配置，只追加路由/中间件/工具挂载。
- `@MCPTool()` 与路由装饰器同时使用时，`MCPTool` 必须在外层（内层先记录路由）。
