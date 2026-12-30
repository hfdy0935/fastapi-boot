<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

[English](https://github.com/hfdy0935/fastapi-boot/blob/main/fastapi_boot/README.md) | 简体中文

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.55-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;简单易用、功能强大的FastAPI工具库，支持CBV、依赖注入、声明式公共路由依赖和生命周期等写法，为**提高效率**而生。

> cbv: class based view

**特点**

- 📦 **开箱即用，FastAPI 友好**：兼容 FastAPI，支持 CLI 初始化与渐进式迁移。
- 🐎 **CBV、FBV、IOC、DI、AOP**：类视图/函数视图自由嵌套，类属性声明注入，告别重复依赖声明。
- 🧰 **一大堆好用的工具**：路由、依赖、中间件、生命周期、SQL、MCP、子应用挂载。
- 🎯 **零学习成本**：写法贴近原生 FastAPI，原有能力直接可用。

## 快速开始

### 环境要求

- Python 3.11+
- FastAPI ≥ 0.169（含 Pydantic v2、Uvicorn）

### 安装

```bash
pip install fastapi-boot
# 或者使用 uv
uv add fastapi-boot

# 可选：MCP 工具能力（FastMCP）
pip install "fastapi-boot[mcp]"
# 可选：Tortoise 数据库工具
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
```

### CLI 初始化

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

生成的项目结构：

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

运行 `python main.py` 启动服务。

### 主要功能示例

fastapi-boot 不替换 FastAPI，先用 `provide_app` 创建应用并挂载 Controller，再继续添加原生路由和 `APIRouter`：

```py
import uvicorn
from fastapi import APIRouter
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    Post,
    provide_app,
)
from fastapi_boot.mcp_utils import MCPTool


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return get_user_data(user_id)


@Controller('/user', tags=['FastAPI Boot'])
class UserController:
    service: UserService

    @MCPTool(description='获取用户信息')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


# 先用 provide_app 创建 FastAPI 实例并挂载 fastapi-boot 视图
app = provide_app(controllers=[UserController])


# 再添加原生 FastAPI 路由：接口与上面保持一致，只有前缀不同
native_router = APIRouter(prefix='/native', tags=['FastAPI'])


@native_router.get('/{user_id}')
async def native_get_user(user_id: int):
    return get_user_data(user_id)


@native_router.post('/me')
async def native_me():
    return {'current_user': get_user_data(0)}


app.include_router(native_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

Swagger UI 中通过 `tags` 将两个框架的接口分组展示：

<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/swagger-mixed.png" width="720" alt="Swagger UI 中按 tags 分组展示 FastAPI 与 FastAPI Boot 接口">
</p>

### 与原生 FastAPI 对比

- **路由组织**：fastapi-boot 用 `@Controller` 类集中管理接口（`@Get`/`@Post` 装饰方法）；原生 FastAPI 用 `APIRouter` 挂载独立函数。
- **依赖注入**：fastapi-boot 通过 `@Injectable` 注册 Service，类属性 `service: UserService` 声明一次所有接口共享；原生 FastAPI 直接调用普通函数（业务复杂后需自行管理实例或用 `Depends` 逐个声明）。
- **应用组装**：fastapi-boot 由 `provide_app(controllers=[...])` 统一注册控制器；原生 FastAPI 需要手动创建 `FastAPI` 并 `include_router`。
- **MCP 工具**：fastapi-boot 只需在路由上叠加 `@MCPTool()`；原生 FastAPI 需先通过 `app.mcp()` 创建 MCP 实例，再在路由上叠加 `mcp.tool()` 装饰器。

### Tortoise 工具

```py
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## 文档

- 在线文档：[中文](https://hfdy0935.github.io/fastapi-boot/) · [English](https://hfdy0935.github.io/fastapi-boot/en/)
- 示例项目：[API 用法示例](https://hfdy0935.github.io/fastapi-boot/examples/) · [点餐系统](https://hfdy0935.github.io/fastapi-boot/examples/order-system)
- 所有 API：[中文](https://hfdy0935.github.io/fastapi-boot/api/) · [English](https://hfdy0935.github.io/fastapi-boot/en/api/)
- 更新记录：[Release Notes](https://hfdy0935.github.io/fastapi-boot/release-notes/)
- 问题反馈：[GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI：[fastapi-boot](https://pypi.org/project/fastapi-boot/)

## 参与贡献

欢迎提交 Issue 和 PR。本地开发：

```bash
uv sync                    # 安装依赖
cd tests && uv run pytest  # 运行测试
cd website && npm run dev  # 本地预览文档站
```

如果觉得这个项目对你有帮助，欢迎点个 [Star](https://github.com/hfdy0935/fastapi-boot) 支持一下。

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
