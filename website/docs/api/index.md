# 所有 API

完整导出列表：

```python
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

# Tortoise 工具
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete as SqlDelete
```

## 应用

### provide_app

创建并组装 `FastAPI` 实例。传入的 `controllers` 会在此时挂载到应用上。

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[UserController])
```

第一个参数可以传自己的 `FastAPI` 实例（例如已经配好 `lifespan`、异常处理器），此时只做路由挂载：

```python
from fastapi import FastAPI

app = provide_app(FastAPI(title='Demo'), controllers=[UserController])
```

`controllers` 也可以传入顶层 FBV。

## 路由

### Get / Post / Put / Delete / Head / Patch / Trace / Options

函数视图与类方法通用的路由装饰器，参数与 FastAPI 的路由参数一致（`path`、`response_model`、`tags`、`dependencies` 等）。

```python
@Get('/users', response_model=list[UserVO])
async def list_users():
    ...
```

### Req

通用请求装饰器，通过 `methods` 指定方法。

```python
@Req('/items', methods=['GET', 'POST'])
def items():
    ...
```

### WebSocket（别名 WS）

WebSocket 路由装饰器。

```python
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

## 控制器

### Controller

类视图装饰器，参数与 `APIRouter` 一致。可以嵌套 `@Prefix` 组织多层路由。

```python
@Controller('/user')
class UserController:
    user_service: UserService   # 类属性注入

    @Get('/all')
    async def get_all(self):
        return await self.user_service.get_all()
```

### Prefix

在 `Controller` 内部划分隔离块，可以任意层嵌套。

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

## 依赖注入

### Injectable

把一个类注册为 Bean，装饰时即创建单例。

```python
@Injectable
class UserService: ...

@Injectable('named_user_service')
class NamedUserService: ...
```

### Bean

把一个工厂函数的返回值注册为 Bean，返回值必须标注类型。

```python
@Bean
def create_user() -> User:
    return User(name='foo', age=18)

@Bean('admin')
def create_admin() -> User:
    return User(name='admin', age=30)
```

### inject

从容器中取出依赖，支持按类型或"类型 + 名字"。

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

### use_dep

作为类属性声明公共依赖，效果等价于给该 Controller 下所有 endpoint 加一个 `Depends`，并在请求时把结果写到实例属性上。

```python
from fastapi_boot.core import use_dep

def get_ua(request: Request):
    return request.headers.get('user-agent', '')

@Controller('/foo')
class FooController:
    ua = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

第二个参数 `use_cache` 与 `Depends` 的同名参数一致，默认 `True`。

## 中间件

### use_http_middleware / use_ws_middleware

在 Controller（或其 `@Prefix` 隔离块）上声明 HTTP / WebSocket 中间件。

```python
@Controller('/middleware')
class MiddlewareController:
    @Prefix()
    class _:
        _ = use_http_middleware(http_middleware_1, http_middleware_2)
        __ = use_ws_middleware(ws_middleware, only_message=True)

        @Get('/local')
        def local(self):
            return 'ok'
```

中间件函数签名与 Starlette 一致：`(request, call_next)` / `(websocket, call_next)`。
