# 所有 API

本页是 `fastapi_boot`、`fastapi_boot.mcp_utils` 与 `fastapi_boot.tortoise_utils` 全部公开 API 的分类索引；每个 API 单独一页，包含**签名、参数表、返回值、用法示例与注意**；上手流程与场景示例见对应指南章节。

`fastapi_boot` 包根目录再导出全部核心 API；`fastapi_boot.core` 下的同名导入仍然可用，但推荐直接使用包根目录。

## 导出列表

```python
from fastapi_boot import (
    # 应用
    provide_app,
    # 控制器
    Controller, Prefix,
    # 路由
    Get, Post, Put, Delete, Head, Patch, Trace, Options,
    Req, WebSocket as WS,   # WS 是 WebSocket 路由装饰器的别名
    # 依赖注入
    Injectable, Bean, inject, use_dep,
    # 中间件
    use_http_middleware, use_ws_middleware,
)

# MCP 工具（可选依赖 fastmcp）
from fastapi_boot.mcp_utils import MCPTool

# Tortoise 工具（可选依赖 tortoise-orm）
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete
```

> 内部模块（`core/routing.py`、`core/model.py`、`core/stores.py`、`core/DI.py` 等）不在公开 API 承诺范围内，版本升级可能调整，请勿直接依赖。`fastapi_boot.core` 下的同名导出仍兼容可用。

## 应用

- [provide_app](/api/application/provide-app)：创建并组装 `FastAPI`，统一挂载视图与 MCP 工具，返回 `(app, mcp)`。

## 控制器

- [Controller](/api/controller/controller)：继承 `APIRouter` 的控制器，装饰类或链式装饰函数。
- [Prefix](/api/controller/prefix)：Controller 内部的隔离块，可任意层嵌套。

## 路由

- [路由装饰器通用参数](/api/routing/common-parameters)：`Get` 等装饰器的完整参数总表。
- [Get](/api/routing/get) / [Post](/api/routing/post) / [Put](/api/routing/put) / [Delete](/api/routing/delete) / [Head](/api/routing/head) / [Patch](/api/routing/patch) / [Trace](/api/routing/trace) / [Options](/api/routing/options)：固定 HTTP 方法装饰器。
- [Req](/api/routing/req)：用 `methods` 指定一个或多个方法的通用装饰器。
- [WebSocket（WS）](/api/routing/websocket)：WebSocket 路由装饰器。

## 依赖注入

- [Injectable](/api/di/injectable)：按类型（或类型 + 名字）注册类单例。
- [Bean](/api/di/bean)：把工厂函数返回值按返回注解注册为 Bean。
- [inject](/api/di/inject)：从容器取出 Bean。
- [use_dep](/api/di/use-dep)：以类属性声明请求级依赖，通过 `self.<name>` 读取。

## 中间件

- [use_http_middleware](/api/middleware/http)：本层 HTTP 中间件（洋葱模型）。
- [use_ws_middleware](/api/middleware/ws)：本层 WebSocket 中间件。

## MCP

- [MCPTool](/api/mcp/mcp-tool)：通过 `endpoint` 或 `route` 两种方式把 HTTP 路由注册为 MCP 工具。

## Tortoise 工具

使用前需安装可选依赖并初始化 Tortoise，见 [Tortoise 工具](/guide/tortoise)。

- [Sql](/api/tortoise/sql)：原生 SQL，返回 `tuple[int, list[dict]]`。
- [Select](/api/tortoise/select)：查询并按注解映射为模型。
- [Insert](/api/tortoise/insert)：插入，返回受影响行数。
- [Update](/api/tortoise/update)：更新，返回受影响行数。
- [Delete](/api/tortoise/delete)：删除，返回受影响行数。

## 下一步

- 回到[快速开始](/guide/)串一遍完整流程
- 查看[依赖注入](/guide/dependency-injection)与[公共依赖](/guide/common-dependency)的使用场景
- 查看 [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- 查看 [Tortoise 工具](/guide/tortoise)：参数化原生 SQL 与安全实践
