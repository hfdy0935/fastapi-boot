# 路由与视图

路由的声明方式一共三种，装饰器参数与 FastAPI 的 `app.get` / `APIRouter.get` 完全一致，声明完就会被收集，最后统一交给 `provide_app` 组装：

| 写法                               | 路由挂在哪           | 适用场景           |
| ---------------------------------- | -------------------- | ------------------ |
| `@Get('/ping')`                    | 应用本身             | 独立接口，无前缀   |
| `@Controller('/api').get('/ping')` | 该 `Controller` 实例 | 单个接口，需要前缀 |
| `@Controller('/user')` 装饰类      | 该类                 | 多接口聚合，推荐   |

可用的装饰器：

| 装饰器                                                       | 说明                                  |
| ------------------------------------------------------------ | ------------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options` | 对应 HTTP 方法                        |
| `Req` / `Controller().api_route()`                           | 通用路由，用 `methods=[...]` 指定方法 |
| `WS` / `Controller().websocket()`                            | WebSocket 路由                        |

## 函数视图（FBV）

### 直接装饰顶层函数

顶层函数直接挂到应用上，不带前缀：

```python
from fastapi_boot.core import Get

@Get('/ping')
def ping():
    return 'pong'
```

### 挂在 Controller 实例上

给单个接口加前缀时，可以创建 `Controller` 实例并调用它的方法装饰函数，这个实例只承载被它装饰的这一个 endpoint：

```python
from fastapi_boot.core import Controller

@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

最终路径是 `/api/ping`。实例上的 `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.options` 与同名装饰器等价；`.api_route(...)`、`.websocket(...)`、`.websocket_route(...)` 同样可以这样挂载，参数与对应的装饰器一致。

这种写法的函数会被当作普通 endpoint，只适合顶层函数；需要访问实例状态的接口请用下面的类视图。

## 通用路由：Req 与 api_route

需要让一个路径同时响应多个方法时，用 `Req`（或 `api_route`）指定 `methods`：

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

## 类视图（CBV）

类视图是推荐的组织方式：路由前缀写在 `@Controller` 上，方法上的装饰器只关心自己的路径。

```python
from fastapi_boot.core import Controller, Get, Post

@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto
```

方法第一个参数是 `self`，运行时框架会自动传入当前 Controller 实例，你的 endpoint 参数列表里不需要声明它。

方法上的装饰器只有在类被 `@Controller`（或 `@Prefix`）装饰时才会被扫描到，单独的 `@Get` 不会生成路由。

## 路由参数

`response_model`、`tags`、`dependencies`、`include_in_schema` 等参数直接透传，写法和 FastAPI 一致：

```python
@Controller('/user', tags=['用户'])
class UserController:
    @Get('/all', response_model=list[UserVO], summary='查询全部用户')
    async def get_all(self):
        ...
```

## Prefix：路由分组与隔离

`@Prefix` 用于在 Controller 内部划分路由块，可以嵌套任意层，每层都会拼接前缀。

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

上面这个接口的最终路径是 `/admin/v1/ping`。

`@Prefix` 更重要的用途是**隔离配置**：在块内声明的 `use_dep` 和中间件只对该块内的 endpoint 生效，详见[公共依赖](/guide/common-dependency)与[中间件](/guide/middleware)。

```python
@Controller('/foo')
class FooController:
    # 父级的路由，不受块内依赖影响
    @Get('/bar1')
    def fn1(self):
        return ''

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_query_p)   # 只影响本块内的 endpoint

        @Post('/bar2')
        def fn2(self):
            return self.p
```

多层嵌套时，每一层都会继承上一层的前缀，路径按声明顺序拼接。

## WebSocket

`WS` 是 `WebSocket` 的别名，用法与 HTTP 路由一致：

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
from fastapi_boot.core import WS

@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()
```

挂在 `Controller` 实例上时还可以用 `.websocket(...)` 或 `.websocket_route(...)`。

WebSocket 的中间件用法见[中间件](/guide/middleware)。
