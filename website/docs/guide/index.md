# 快速开始

## 安装

```bash
pip install fastapi-boot
# 或者使用 uv
uv add fastapi-boot
```

要求 Python `>= 3.11`。

## 最小示例

```python
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app
import uvicorn


# fbv，函数视图
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# fbv，挂在 Controller 上
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# cbv，类视图
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

同样的接口用原生 FastAPI 需要创建 `FastAPI`、多个 `APIRouter` 并逐个 `include_router`，而这里只需要把视图声明出来。

## 通过 CLI 初始化

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

会生成一个可直接运行的工程骨架。

## 下一步

- [路由与视图](/guide/routing)：CBV / FBV、Prefix 分组与嵌套、WebSocket
- [依赖注入](/guide/dependency-injection)：`Injectable`、`Bean`、`inject` 与类属性注入
- [公共依赖](/guide/common-dependency)：`use_dep` 与 `@Prefix` 隔离
- [中间件](/guide/middleware)：HTTP 与 WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [Tortoise 工具](/guide/tortoise)：声明式 SQL
- [所有 API](/api/)：完整导出列表与用法速查
