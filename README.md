<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>


<div align="center">

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.53-blue
)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>




&emsp;&emsp;简单易用、功能强大的FastAPI工具库，支持CBV、依赖注入、声明式公共路由依赖和生命周期等写法，为**提高效率**而生。
> cbv: class based view

**特点**
- 📦**无缝集成FastAPI，开箱即用**，继承FastAPI的优点，支持通过`CLI`初始化。
- 🐎**支持`CBV`、`FBV`**，想套多少层就套多少层，路由层级关系更清晰。
- ✅ **践行`IOC`、`DI`、`AOP`**，开发更高效。
- 🌈**公共依赖提取**，结合多层`CBV`，避免`endpoint`中大量的`Depends`。
- 🔨**丰富的工具**，生命周期、异常处理、中间件、`tortoise`工具。
- 🤖**按需暴露 MCP 工具**，普通 HTTP 接口叠加 `@MCPTool()` 即可同时服务 AI 客户端（基于 FastMCP）。


## 1. 快速开始

### 1.1 安装 
```bash
pip install fastapi-boot
# 或者使用uv
uv add fastapi-boot

# 可选：启用 MCP 工具能力（FastMCP）
pip install "fastapi-boot[mcp]"
```

### 1.2 和FastAPI比较
📌要实现这些接口
<img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/image.png"/>

1. 用fastapi_boot
```py
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, provide_app, Post
import uvicorn


# fbv, function based view
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# fbv
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# cbv, class based view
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

- 用fastapi

```py
from typing import Annotated
from fastapi import APIRouter, FastAPI, Query
import uvicorn


app = FastAPI()

@app.get('/r1')
def endpoint1():
    return '/r1'


router1 = APIRouter(prefix='/r2')

@router1.get('')
def endpoint2():
    return '/r2'

app.include_router(router1)


router2 = APIRouter(prefix='/r3')

@router2.get('/1')
async def endpoint3():
    return '/r3/1'

@router2.post('/2')
def endpoint4(q: Annotated[str, Query()]):
    return dict(query=q, path='/r3/2')

app.include_router(router2)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```


### 1.3  💡通过CLI生成：
```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```
<img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/image-1.png"/>


## 2. 所有API

```py
from fastapi_boot.core import (
    Injectable,
    Bean,
    provide_app, 
    use_dep, 
    use_http_middleware, 
    use_ws_middleware, 
    inject,
    Controller,
    Delete,
    Get,
    MCPTool,
    Head,
    Options,
    Patch,
    Post,
    Prefix,
    Put,
    Req,
    Trace,
    WebSocket as WS,
)

# tortoise工具
from fastapi_boot.tortoise_util import Sql, Select, Update, Insert, Delete as SqlDelete
```


## 3. MCP 工具（把接口暴露给 AI）

安装可选依赖后，在普通接口上叠加 `@MCPTool()`，同一个函数即可同时作为 HTTP 接口和 [MCP](https://modelcontextprotocol.io/) 工具，底层基于 FastAPI 官方集成的 FastMCP，无需重复编写函数：

```py
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    # @MCPTool() 必须叠在 @Get()/@Post() 等路由装饰器外层
    @MCPTool(description='获取所有图书')
    @Get('/all')
    def get_all_books(self):
        return [{'name': '...'}]


app = provide_app(controllers=[BookController])
```

- MCP 端点默认为 `/mcp`（挂载的子应用为 `/app1/mcp`），可用 `fastmcp list http://127.0.0.1:8000/mcp` 直接验证。
- 工具名默认取函数名，入参 JSON Schema 由函数签名自动生成，docstring 即工具描述；支持 `name`、`description`、`tags`、`timeout`、`auth` 等参数。
- 支持类方法、嵌套 `Prefix`、链式与裸装饰的顶层函数（顶层函数需加入 `provide_app(controllers=[...])`）；WebSocket 接口不会注册为工具。
- MCP 调用不经过 FastAPI 依赖解析，公网暴露时鉴权请使用 `app.mcp(auth=...)`。

完整指南：[MCP 工具（中文）](https://hfdy0935.github.io/fastapi-boot/zh/guide/mcp) · [English](https://hfdy0935.github.io/fastapi-boot/en/guide/mcp)
