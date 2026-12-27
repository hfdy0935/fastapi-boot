# 子应用

一个稍大的服务通常按业务拆成多个子应用，根应用只负责挂载。FastAPI 的 `mount` 在这里依然适用，而 FastAPI Boot 的依赖容器是**进程级共享**的，子应用之间可以直接互相注入。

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

## 依赖共享

子应用里注册的 Bean 对整个进程可见，因此 `user1` 里 `@Injectable` 的服务可以直接注入到 `user2` 的 Controller 中——前提是 `user1` 的模块已经被导入（依赖顺序即导入顺序）。
