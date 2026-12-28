# 子应用

稍大的服务通常按业务拆成多个子应用，根应用只负责挂载。这里用的就是 FastAPI 原生的 `mount`，依赖容器是**进程级共享**的，子应用之间可以直接互相注入。

## 目录结构

```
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

根应用可以是原生 `FastAPI`，也可以是 `provide_app` 返回的实例：

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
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

子应用的路由路径会带上挂载前缀，例如 `GET /user1/user`。

在子应用上声明的[中间件](/guide/middleware)按子应用内部路径匹配，挂载前缀不影响匹配。

## 依赖共享

子应用里注册的 Bean 对整个进程可见，因此 `user1` 里 `@Injectable` 的服务可以直接注入到 `user2` 的 Controller 中：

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

使用时通过 `self.service.greet()` 访问。前提是 `user1` 的模块已经被导入——依赖顺序即导入顺序，缺失依赖会在装饰时立即抛 `InjectFailException`。

## 下一步

- [Tortoise 工具](/guide/tortoise)：在子应用中使用数据库工具
- [所有 API](/api/#provide_app)：`provide_app` 参数说明
