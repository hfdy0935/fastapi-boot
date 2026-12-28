# 快速开始

## 环境要求

- Python `>= 3.11`
- 安装包会自动带入 `fastapi`、`pydantic`、`uvicorn`

## 安装

```bash
pip install fastapi-boot
# 或者
uv add fastapi-boot
```

需要 [Tortoise 工具](/guide/tortoise) 时，再按数据库安装可选依赖：

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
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


# FBV：挂在 Controller 实例上，共享它的前缀
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV：类视图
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

需要记住两件事：

- 装饰器只负责**收集**路由，真正挂载发生在 `provide_app`。任何视图（顶层函数、`Controller` 类）都必须出现在 `controllers` 里。
- `provide_app` 返回标准 `FastAPI` 实例，可以继续 `app.add_middleware(...)`、`app.mount(...)`、`app.add_exception_handler(...)`，也可以直接传入一个已经配好 `lifespan` 的实例，详见[所有 API](/api/)。

启动：

```bash
python main.py
# 或者
uvicorn main:app --reload
```

访问 `http://127.0.0.1:8000/docs` 查看自动生成的接口文档。

同样的 4 个接口，用原生 FastAPI 需要创建 `FastAPI`、两个 `APIRouter` 并逐个 `include_router`；这里只需声明视图再交给 `provide_app`。

## 通过 CLI 初始化

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| 参数      | 默认值      | 说明                                                     |
| --------- | ----------- | -------------------------------------------------------- |
| `--name`  | `demo`      | Controller 名称，同时决定文件路径 `src/controller/<name>.py` |
| `--host`  | `127.0.0.1` | 写入 `uvicorn.run` 的监听地址                            |
| `--port`  | `8000`      | 监听端口                                                 |
| `--reload`| 关闭        | 是否开启热重载                                           |

生成结构：

```
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

在项目根目录执行 `python main.py` 即可运行。当前目录已存在 `main.py` 或同名 Controller 文件时，命令会直接报错退出。

## 下一步

- [路由与视图](/guide/routing)：三种声明方式、参数透传、`@Prefix` 分组与嵌套、WebSocket
- [依赖注入](/guide/dependency-injection)：`@Injectable`、`@Bean`、`inject` 与类属性注入
- [公共依赖](/guide/common-dependency)：`use_dep` 与按层隔离
- [中间件](/guide/middleware)：HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [Tortoise 工具](/guide/tortoise)：声明式原生 SQL
- [所有 API](/api/)：完整导出与参数速查
