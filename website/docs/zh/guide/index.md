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

| Extra             | 内容                            |
| ----------------- | ------------------------------- |
| `[mcp]`           | `fastmcp>=4.2.11`，MCP 工具注册 |
| `[db]`            | Tortoise ORM + SQLite 驱动      |
| `[db-mysql]`      | Tortoise ORM + MySQL 驱动       |
| `[db-postgresql]` | Tortoise ORM + PostgreSQL 驱动  |
| `[db-all]`        | 以上全部数据库驱动              |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## 最小示例（与原生 FastAPI 混用）

fastapi-boot 不是独立框架，也不要求把所有路由都改成 `@Controller`。新建 `main.py`，先用 `provide_app` 创建标准 `FastAPI` 实例并挂载 fastapi-boot 视图，再继续添加原生路由与 `APIRouter`：

```python
import uvicorn
from fastapi import APIRouter
from fastapi_boot.core import Controller, Get, provide_app


# 1. fastapi-boot Controller
@Controller('/boot', tags=['FastAPI Boot'])
class BootController:
    @Get('/hello')
    def hello(self):
        return {'from': 'fastapi-boot'}


# 2. 先用 provide_app 创建 FastAPI 实例并挂载 fastapi-boot 视图
app = provide_app(controllers=[BootController])


# 3. 再添加原生 FastAPI 路由（路径保持一致，仅前缀不同）
@app.get('/native/hello', tags=['FastAPI'])
def native_route():
    return {'from': 'fastapi'}


# 4. 原生 APIRouter 照常 include
router = APIRouter(prefix='/native-router', tags=['FastAPI'])


@router.get('/hello')
def router_hello():
    return 'pong'


app.include_router(router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

最终接口：`GET /boot/hello`、`GET /native/hello`、`GET /native-router/hello`，路径保持一致，仅前缀不同。

Swagger UI 中通过 `tags` 将两个框架的接口分组展示：

![Swagger UI 中按 tags 分组展示 FastAPI 与 FastAPI Boot 接口](/swagger-mixed.png)

启动后访问 `http://127.0.0.1:8000/docs` 查看自动生成的接口文档。

说明：

- 原生 `@app.get`、`APIRouter`、`include_router`、`mount`、lifespan、异常处理器、CORS、`add_middleware` 等 FastAPI 能力全部保留，且不需要放进 `controllers`。
- fastapi-boot 声明的 `@Get` / `@Controller` 等视图需要放进 `provide_app(controllers=[...])` 才会挂载；`use_dep`、按层中间件、`@MCPTool()` 也只作用于这些 fastapi-boot 视图。
- 示例先 `provide_app()` 创建 app 再追加原生路由；也可以先创建并配置 `FastAPI` 实例，再 `provide_app(app=app, controllers=[...])` 追加挂载。
- 原生路由继续使用 FastAPI 原生 `Depends`、中间件与依赖解析；fastapi-boot 不会接管或改写它们。

## 核心心智模型：先收集，后挂载

看过示例，再看它背后的机制。记住一条主线即可：**装饰器只记录声明，`provide_app` 才真正生效**。

```text
写代码（import 模块）                启动应用（provide_app）
──────────────────────              ──────────────────────
@Get / @Controller                 统一挂载：路由、依赖、
@use_dep / 中间件 / @MCPTool   中间件、MCP 工具
        │                                    │
        └──────── 记录（不碰 FastAPI）──────► 标准 FastAPI 实例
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

`provide_app` 的 `app`、`controllers`、`mcp` 可选参数、实现原理与边界见 [provide_app](/api/application/provide-app)。

## 通过 CLI 初始化

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| 参数       | 默认值      | 说明                                |
| ---------- | ----------- | ----------------------------------- |
| `--name`   | `demo`      | Controller 名称，决定生成的文件路径 |
| `--host`   | `127.0.0.1` | 监听地址                            |
| `--port`   | `8000`      | 监听端口                            |
| `--reload` | 关闭        | 是否开启热重载                      |

生成结构：

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

在项目根目录执行 `python main.py` 即可运行。当前目录已存在 `main.py` 或同名 Controller 文件时，命令会直接报错退出。

## 下一步

- [路由与视图](/guide/routing)：三种声明方式与视图选型、参数透传、`@Prefix` 分组与嵌套、WebSocket、路径边界
- [依赖注入](/guide/dependency-injection)：`@Injectable`、`@Bean`、`inject` 与类属性注入
- [公共依赖](/guide/common-dependency)：`use_dep` 与按层隔离
- [中间件](/guide/middleware)：HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- [Tortoise 工具](/guide/tortoise)：声明式原生 SQL
- [所有 API](/api/)：完整导出与参数速查
