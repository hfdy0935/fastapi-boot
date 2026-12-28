# 子应用

稍大的服务通常按业务拆成多个子应用，根应用只负责挂载。这里使用的就是 FastAPI 原生的 `mount`，因此根应用可以是普通 `FastAPI`，也可以是 `provide_app` 返回的实例。

## 目录结构

```text
.
├── main.py
└── modules
    ├── user1
    │   ├── app.py
    │   └── controller.py
    └── user2
        ├── app.py
        └── controller.py
```

## 根应用

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
```

也可以把根应用交给 `provide_app` 统一组装（根应用自身的 Controller 与子应用可以共存）：

```python
from fastapi_boot.core import provide_app
from modules.user1.app import app as app1

app = provide_app(controllers=[RootController])
app.mount('/user1', app1)
```

## 子应用

每个子应用仍然用 `provide_app` 组装自己的 Controller：

```python
# modules/user1/app.py
from fastapi_boot.core import provide_app
from modules.user1.controller import UserController

app = provide_app(controllers=[UserController])
```

```python
# modules/user1/controller.py
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'user1'
```

子应用路由会带上挂载前缀，例如 `GET /user1/user`。

## 挂载后的路径与中间件匹配

- 子应用内 `@Controller('/user')` + `@Get()` 的完整外部路径是 `/user1/user`。
- 子应用上声明的[中间件](/guide/middleware)按**子应用内部路径**匹配，挂载前缀（此处 `/user1`）不影响匹配，静态路由实测 `/user1/user/all` 能正确命中。
- 已知限制：带路径参数的路由（`/user/{name}`）层中间件不会命中，详见[中间件匹配规则](/guide/middleware#匹配规则)。

## MCP 端点

每个通过 `app.mcp()` 创建过 MCP 的子应用都有自己的 FastMCP 实例与 `/mcp` 端点，挂载后：

| 子应用 | MCP 端点（外部访问） |
| ------ | -------------------- |
| `app.mount('/user1', app1)` | `/user1/mcp` |
| `app.mount('/user2', app2)` | `/user2/mcp` |

因此多个业务子应用可以各自暴露独立的 MCP 服务，工具集天然隔离；同一子应用内的多个 `@MCPTool()` 共享该子应用的同一个 FastMCP 实例。若希望统一在根应用暴露，可把工具集中在一个应用，或在根应用创建 `mcp` 实例并通过 `provide_app(mcp=mcp)` 注入（注意 `mount` 子应用的端点与根端点是分开的）。

## 依赖共享：进程级容器

DI 容器是**进程级单例**，与 app 实例无关。子应用里注册的 Bean 对整个进程可见，因此 `user1` 里 `@Injectable` 的服务可以直接注入到 `user2` 的 Controller：

```python
# modules/user1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'user1'
```

```python
# modules/user2/controller.py
from fastapi_boot.core import Controller, Get
from modules.user1.service import UserService


@Controller('/user')
class User2Controller:
    service: UserService

    @Get()
    def fn(self):
        return 'user2'
```

使用时通过 `self.service.greet()` 访问。前提是 `user1` 的模块已经被导入——**依赖顺序即导入顺序**，缺失依赖会在装饰时立即抛 `InjectFailException`。在根应用入口集中 import 各子应用模块（或通过导入子应用的 `app` 触发）即可保证顺序。

> 容器全局共享也意味着：不同子应用若注册了**同类型无名字**的 Bean，后注册者会替换前者并发出警告。多子应用并存时，建议用名字区分，或把同名类型约束在各自业务域内。

## 生命周期与数据库

- 每个子应用是独立的 `FastAPI` 实例，可拥有自己的 `lifespan`；`mount` 后由 Starlette 管理子应用生命周期。
- Tortoise 连接是进程级的，通常在根应用（或统一的启动钩子）中 `Tortoise.init` 一次即可，各子应用通过 `connection_name` 选择连接，见[Tortoise 工具](/guide/tortoise)。
- 需要在多个子应用间共享的请求级资源，用 `use_dep` 的 `yield` 依赖并显式设置 `scope`，不要存进全局单例。

## 最佳实践

1. 按业务域拆子应用，根应用只做 `mount` 与全局中间件/异常处理。
2. 在入口显式导入所有子应用模块，保证 Bean 注册顺序；不要依赖隐式副作用。
3. 跨子应用复用的 Service 放共享包，`@Injectable` 注册一次；同名实现用名字区分。
4. MCP 需要按业务隔离时，就让每个子应用拥有自己的 `/<prefix>/mcp`；需要统一入口时在根应用聚合。
5. 路径前缀保持"挂载前缀 + 单段 Controller 前缀"的清晰层次，避免多段 Controller 前缀的拼接问题（见[路由边界](/guide/routing#路径拼接规则与实测边界)）。

## 下一步

- [Tortoise 工具](/guide/tortoise)：在子应用中使用数据库工具
- [MCP 工具](/guide/mcp)：子应用的 MCP 端点与自定义实例
- [所有 API](/api/#provide_app)：`provide_app` 参数说明
