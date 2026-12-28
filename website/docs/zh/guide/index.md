# 快速开始

FastAPI Boot 是一个**声明式的 FastAPI 装配层**：用装饰器描述路由、依赖、中间件与 MCP 工具，最后由 `provide_app` 统一挂载。它不替换 FastAPI——返回的仍是标准 `FastAPI` 实例，原生能力（`mount`、`add_middleware`、异常处理器、lifespan、OpenAPI）全部可用。

## 环境要求

- Python `>= 3.11`
- FastAPI `>=0.169`（开发与文档基于 **0.169.1** 实测）、Pydantic `>=2.14`
- 安装包会自动带入 `fastapi`、`pydantic`、`uvicorn`

## 安装

```bash
pip install fastapi-boot
# 或者
uv add fastapi-boot
```

按需安装可选能力：

| Extra                | 内容                              |
| -------------------- | --------------------------------- |
| `[mcp]`              | `fastmcp>=4.2.11`，MCP 工具注册   |
| `[db]`               | Tortoise ORM + SQLite 驱动        |
| `[db-mysql]`         | Tortoise ORM + MySQL 驱动          |
| `[db-postgresql]`    | Tortoise ORM + PostgreSQL 驱动    |
| `[db-all]`           | 以上全部数据库驱动                 |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## 核心心智模型：先收集，后挂载

记住一条主线即可：**装饰器只登记声明，`provide_app` 才真正生效**。

```text
写代码（import 模块）                启动应用（provide_app）
──────────────────────              ──────────────────────
@Get / @Controller                 统一挂载：路由、依赖、
@use_dep / 中间件 / @MCPTool   中间件、MCP 工具
        │                                    │
        └──────── 登记（不碰 FastAPI）──────► 标准 FastAPI 实例
```

所以：

1. 装饰器不会立刻注册路由，只是把配置记录下来；
2. 调用 `provide_app(controllers=[...])` 时才统一挂载；
3. **用到的视图必须放进 `controllers` 列表**，否则不会生效。

这种设计让 Controller 可以分散在任意模块里，最后统一装配，类似 Spring/NestJS 的思路。

### 一个请求经过了什么

```text
HTTP 请求
  → 路由匹配
  → 全局 / 层中间件（洋葱模型）
  → FastAPI 依赖解析（use_dep 在此执行）
  → Controller 方法
  → 响应序列化（完全走 FastAPI）
```

## 最小示例

新建 `main.py`：

```python
import uvicorn
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app


# FBV：函数视图，直接挂在应用上
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# FBV：挂在 Controller 上，共享它的前缀
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV：类视图（推荐）
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


# 所有视图都要在这里注册，否则不会被挂载
app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

最终接口：`GET /r1`、`GET /r2`、`GET /r3/1`、`POST /r3/2`。

启动后访问 `http://127.0.0.1:8000/docs` 查看自动生成的接口文档。

## 三种视图怎么选

| 写法                                | 路由前缀        | 持有实例状态 | 适用场景                  |
| ----------------------------------- | --------------- | ------------ | ------------------------- |
| `@Get('/x')` 装饰模块顶层函数       | 无              | 否           | 零散、独立的工具接口      |
| `@Controller('/api').get('/x')`     | 该实例的前缀    | 否           | 单接口需要统一前缀/MCP    |
| `@Controller('/user')` 装饰类      | 类前缀，可嵌套  | 是（一个实例，所有请求共享） | 多接口聚合，**推荐默认写法** |

选型建议：

- **一个业务模块一个 `@Controller` 类**，前缀写在类上，方法只关心自己的路径；
- 顶层函数与链式写法适合轻量接口和单接口 MCP 暴露；
- 三种形态可混用，也可用 `app.mount` 拆成子应用，见[子应用](/guide/subapp)。

## 路径前缀的重要约定（务必遵守）

- **`Controller` 的 `prefix` 建议只写一个路径段**，如 `/user`、`/book`，这是官方示例的形态，行为完全正确。
- 需要更深层级（如 `/admin/v1/...`）时，用 `@Prefix('/v1')` 表达；**不要**把多段前缀写在 `Controller('/admin/v1')` 上，当前会产生路径重复。
- `prefix` 不要以 `/` 结尾。
- 链式单接口写法 `@Controller('/a/b').get('/x')` 不受此限制，但仍建议统一用“单段 Controller 前缀 + `@Prefix`”。

完整路径矩阵见[路由与视图](/guide/routing#路径拼接规则与实测边界)。

## 通过 CLI 初始化

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| 参数       | 默认值      | 说明                                       |
| ---------- | ----------- | ------------------------------------------ |
| `--name`   | `demo`      | Controller 名称，决定生成的文件路径         |
| `--host`   | `127.0.0.1` | 监听地址                                   |
| `--port`   | `8000`      | 监听端口                                   |
| `--reload` | 关闭        | 是否开启热重载                             |

生成结构：

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

在项目根目录执行 `python main.py` 即可运行。当前目录已存在 `main.py` 或同名 Controller 文件时，命令会直接报错退出。

## 最佳实践

1. **按业务模块组织 Controller**，如 `controller/user.py`、`controller/order.py`，入口统一登记到 `provide_app`。
2. **显式维护 `controllers` 列表**，不依赖隐式扫描，避免打包或静态检查时被误删。
3. **全局能力交给标准 FastAPI**：CORS、GZip、lifespan、异常处理器直接在返回的 app 上配置；只有“仅属于某组路由”的逻辑才用 `use_http_middleware` / `use_dep` 按层声明。
4. **请求级数据用 `use_dep`，业务单例用 `@Injectable`**，见[依赖注入](/guide/dependency-injection)与[公共依赖](/guide/common-dependency)。

## 已知限制与未解决问题

以下问题当前版本仍然存在，部分属于 FastAPI / FastMCP 上游的固有限制（官方集成同样如此）：

1. **多段 Controller 前缀**会导致路径重复（`Controller('/a/b')` + `/x` 实际为 `/a/b/b/x`）。请用单段前缀 + `@Prefix`，详见[路由与视图](/guide/routing#路径拼接规则与实测边界)。
2. **MCPTool 必须带括号并叠在路由装饰器外层**，否则会有 `invalid MCP decorator usage` 警告且不注册；顶层函数（链式或裸 `@Get`）还需显式加入 `provide_app(controllers=[...])`，见[MCP 工具](/guide/mcp#顶层函数与-websocket-的限制)。
3. **MCP 工具调用不经过 FastAPI 依赖解析**：带参数的 `use_dep`（`Path`/`Query`/`Request` 等）不会在 MCP 侧执行，会退化为普通入参；FastAPI 官方 MCP 集成也有同样边界。
4. **FastMCP 默认遮蔽工具异常详情**，客户端只看到通用错误，堆栈在服务端日志。
5. **层 HTTP 中间件对带路径参数的路由（如 `/user/{name}`）当前不生效**（路由本身正常）。需要时改用原生 `dependencies` 或全局中间件，见[中间件匹配规则](/guide/middleware#匹配规则)。
6. **MCP 默认无鉴权**：公网部署请使用 `app.mcp(auth=...)` 等鉴权方案。
7. **异步端点中 `self.<use_dep>` 有并发覆盖窗口**：Controller 是所有请求共享的单实例，若在首个 `await` 之后才读取 `self.xxx`，可能读到其他请求的值。请在首个 `await` 前捕获到局部变量，或改用 FastAPI 原生 `Depends` 参数，见[共享实例的并发注意](/guide/common-dependency#共享实例的并发注意)。

## 下一步

- [路由与视图](/guide/routing)：三种声明方式、参数透传、`@Prefix` 分组与嵌套、WebSocket、路径边界
- [依赖注入](/guide/dependency-injection)：`@Injectable`、`@Bean`、`inject` 与类属性注入
- [公共依赖](/guide/common-dependency)：`use_dep` 与按层隔离
- [中间件](/guide/middleware)：HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- [Tortoise 工具](/guide/tortoise)：声明式原生 SQL
- [所有 API](/api/)：完整导出与参数速查
