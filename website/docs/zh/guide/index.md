# 快速开始

FastAPI Boot 是 FastAPI 的声明式装配层：用装饰器描述路由、依赖、中间件与 MCP 工具，再由 `provide_app` 统一挂载，返回的仍是标准 `FastAPI` 实例。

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

## 最小示例

新建 `main.py`，与原生 FastAPI 路由混用：

```python
import uvicorn
from fastapi import APIRouter
from fastapi_boot import Controller, Get, provide_app


# 顶层 @Get，对应原生 @app.get
@Get('/boot/hello', tags=['FastAPI Boot'])
def boot_hello():
    return {'from': 'fastapi-boot'}


# fastapi-boot Controller，对应原生 APIRouter
@Controller('/boot', tags=['FastAPI Boot'])
class BootController:
    @Get('/ping')
    def ping(self):
        return {'from': 'fastapi-boot'}


# 先用 provide_app 创建 FastAPI 实例并挂载 fastapi-boot 视图
app, _ = provide_app(controllers=[boot_hello, BootController])


# 原生 @app.get，与顶层 @Get 对应
@app.get('/native/hello', tags=['FastAPI'])
def native_hello():
    return {'from': 'fastapi'}


# 原生 APIRouter，与 @Controller 对应
router = APIRouter(prefix='/native', tags=['FastAPI'])


@router.get('/ping')
def router_ping():
    return {'from': 'fastapi'}


app.include_router(router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

两组接口方法、后缀相同，仅前缀不同；返回 JSON 的 `from` 字段区分框架：

| 对应关系                            | FastAPI Boot    | FastAPI           |
| ----------------------------------- | --------------- | ----------------- |
| 顶层函数：`@Get` ↔ `@app.get`       | `GET /boot/hello` | `GET /native/hello` |
| 路由组：`@Controller` ↔ `APIRouter` | `GET /boot/ping`  | `GET /native/ping`  |

Swagger UI 中按 `tags` 分组展示：

![Swagger UI 中按 tags 分组展示 FastAPI 与 FastAPI Boot 接口](/swagger-quickstart.png)

启动后访问 `http://127.0.0.1:8000/docs` 查看接口文档。

- fastapi-boot 视图（`@Controller`、顶层 `@Get` 等）需要放进 `provide_app(controllers=[...])` 才会挂载，原生 FastAPI 路由不需要。
- 传入已有 `FastAPI` 实例时使用 `provide_app(app=app, controllers=[...])`，详见 [provide_app](/api/application/provide-app)。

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
