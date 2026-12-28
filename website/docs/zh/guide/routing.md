# 路由与视图

路由通过装饰器声明，装饰器参数与 FastAPI 的 `app.get` / `APIRouter.get` 一致。声明只做收集，挂载发生在 `provide_app(controllers=[...])`，所以每个视图都要传给 `controllers`。

## 三种声明方式

| 写法                               | 路由挂在哪           | 适用场景           |
| ---------------------------------- | -------------------- | ------------------ |
| `@Get('/ping')` 装饰模块级函数     | 应用本身，无前缀     | 独立接口           |
| `@Controller('/api').get('/ping')` | 该 `Controller` 实例 | 单个接口需要前缀   |
| `@Controller('/user')` 装饰类      | 该 `Controller` 实例 | 多个接口聚合，推荐 |

可用的路由装饰器：

| 装饰器                                                       | 说明                                  |
| ------------------------------------------------------------ | ------------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options` | 对应 HTTP 方法                        |
| `Req` / `Controller().api_route()`                           | 通用路由，用 `methods=[...]` 指定方法 |
| `WS`（即 `WebSocket`）/ `Controller().websocket()`           | WebSocket 路由                        |

## 函数视图（FBV）

### 直接装饰模块级函数

顶层函数挂到应用上，不带前缀。注意函数必须定义在模块顶层，定义在类或函数内部时会被当作方法处理，单独的 `@Get` 不会生成路由：

```python
from fastapi_boot.core import Get

@Get('/ping')
def ping():
    return 'pong'
```

### 挂在 Controller 实例上

给单个接口加前缀时，创建 `Controller` 实例并调用它的方法装饰函数，这个实例只承载被它装饰的这一个 endpoint：

```python
from fastapi_boot.core import Controller

@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

最终路径是 `/api/ping`。实例上的 `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` 与同名装饰器等价；`.api_route(...)`、`.websocket(...)`、`.websocket_route(...)` 同样可用，参数与对应的装饰器一致。

这种写法只适合顶层函数，函数按普通 endpoint 处理，不会拿到实例状态；需要访问实例状态的接口请使用类视图。

## 通用路由：Req 与 api_route

让一个路径同时响应多个方法时，用 `Req`（或 `api_route`）指定 `methods`：

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

## 类视图（CBV）

推荐的组织方式：前缀写在 `@Controller` 上，方法上的装饰器只关心自己的路径。

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, Post


class UserDTO(BaseModel):
    name: str


@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto
```

- 方法第一个参数命名为 `self` 时，框架会在调用时自动传入当前 Controller 实例，endpoint 参数列表里不需要声明它。
- 路径为 `''`（如 `@Post()`）表示直接使用当前层的前缀，即 `POST /user`。
- 方法上的装饰器只有所在类被 `@Controller`（或 `@Prefix`）装饰时才会被扫描；类必须传给 `provide_app`。

## 路由参数

`response_model`、`status_code`、`tags`、`dependencies`、`include_in_schema` 等参数直接透传，写法和 FastAPI 一致：

```python
from fastapi_boot.core import Controller, Get


@Controller('/user', tags=['用户'])
class UserController:
    @Get('/all', response_model=list[str], summary='查询全部用户')
    async def get_all(self):
        return []
```

完整参数见[所有 API](/api/#路由装饰器通用参数)。

## Prefix：路由分组与隔离

`@Prefix` 在 Controller 内部划分路由块，可以任意层嵌套，每层前缀按声明顺序直接拼接：

```python
from fastapi_boot.core import Controller, Get, Prefix


@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

最终路径是 `/admin/v1/ping`。

拼接规则：

| 声明                                                        | 最终路径        |
| ----------------------------------------------------------- | --------------- |
| `@Controller('/user')` + `@Get('/all')`                     | `/user/all`     |
| `@Controller('/user')` + `@Post()`                          | `/user`         |
| `@Controller('/user')` + `@Prefix('/v1')` + `@Get('/ping')` | `/user/v1/ping` |

前缀是按字符串直接拼接的，**不要以 `/` 结尾**，否则会出现 `//`。

`@Prefix` 更重要的用途是**隔离配置**：`use_dep`、中间件、类属性注入都只作用于声明所在的那一层，内层块不受外层影响，也不会反向影响外层，详见[公共依赖](/guide/common-dependency)与[中间件](/guide/middleware)。每层都是独立的类实例，内层拿不到外层 Controller 的属性，需要时在内层重新声明。

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)

    @Get('/bar1')
    def fn1(self):
        return self.p          # 本层声明的依赖

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # 内层独立声明，与外层互不影响

        @Get('/bar2')
        def fn2(self):
            return self.p
```

## WebSocket

`WS` 是 `WebSocket` 路由装饰器的别名，参数只有 `path`、`name`、`dependencies`：

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

也可以作为函数视图直接挂到应用上：

```python
from fastapi import WebSocket
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

WebSocket 的中间件用法见[中间件](/guide/middleware)。

## 路由顺序

同一层内按声明顺序注册，FastAPI 也按注册顺序匹配。静态路径要写在动态路径前面，否则 `/{name}` 会先吃掉 `/all`：

```python
@Controller('/user')
class UserController:
    @Get('/all')          # 先注册 /user/all
    def get_all(self):
        return []

    @Get('/{name}')       # 再注册 /user/{name}
    def get_by_name(self, name: str):
        return name
```

## 组装

以上所有视图最后都要交给 `provide_app`，否则不会挂载：

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

## 下一步

- [依赖注入](/guide/dependency-injection)：把 Service 注入到 Controller
- [公共依赖](/guide/common-dependency)：用 `use_dep` 抽取本层重复依赖
- [中间件](/guide/middleware)：给路由加 HTTP / WebSocket 中间件
