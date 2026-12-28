# 路由与视图

路由通过装饰器声明，参数与 FastAPI 的 `app.get` / `APIRouter.get` 一致。**声明只做收集，挂载发生在 `provide_app(controllers=[...])`**，所以每个视图都要传给 `controllers`。

## 可用装饰器

| 装饰器                                                       | 对应 FastAPI 能力               |
| ------------------------------------------------------------ | ------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options` | 对应 HTTP 方法                  |
| `Req` / `Controller().api_route()`                           | 通用路由，用 `methods=[...]` 指定方法 |
| `WS`（`WebSocket` 的别名）/ `Controller().websocket()`       | WebSocket 路由                  |

完整参数见[所有 API](/api/#路由装饰器通用参数)。

## 三种声明方式

| 写法                               | 路由挂在哪                  | 持有实例状态 | 适用场景             |
| ---------------------------------- | --------------------------- | ------------ | -------------------- |
| `@Get('/ping')` 装饰模块级函数     | 应用本身，无前缀            | 否           | 独立、零散接口       |
| `@Controller('/api').get('/ping')` | 该 `Controller` 实例       | 否           | 单接口需要前缀/MCP   |
| `@Controller('/user')` 装饰类      | 该 `Controller` 实例        | 是           | 多接口聚合，推荐     |

### 方式一：模块顶层函数（FBV）

直接装饰**模块顶层**函数，挂到应用上、不带前缀。

```python
from fastapi_boot.core import Get

@Get('/ping')
def ping():
    return 'pong'
```

> 定义在类或其他函数内部的函数不会被当作顶层路由，需移到模块顶层，或改用下面的类视图/链式写法。

### 方式二：挂在 Controller 实例上（链式 FBV）

给单个接口加前缀时，创建 `Controller` 实例并调用其方法装饰函数：

```python
from fastapi_boot.core import Controller

@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

最终路径是 `/api/ping`。`.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` 与同名装饰器等价；`.api_route(...)`、`.websocket(...)` 也可用。

> 链式写法支持多段前缀（`Controller('/a/b')` + `/x` → `/a/b/x`），但只适合顶层函数，没有实例状态，也不能按层使用 `@Prefix`。

### 方式三：类视图（CBV，推荐）

前缀写在 `@Controller` 上，方法上的装饰器只关心自己的路径：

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

- 方法第一个参数写 `self` 即可，框架会自动传入实例；不写 `self` 也能工作，但拿不到实例状态。
- 路径为 `''`（如 `@Post()`）表示直接使用当前层前缀，即 `POST /user`。
- 方法装饰器只有在类被 `@Controller`（或 `@Prefix` 块）装饰时才会生效，类必须传给 `provide_app`。
- Controller 实例全局共享，请求级数据注意[并发覆盖问题](/guide/common-dependency#共享实例的并发注意)。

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

`methods` 未指定时默认 `['GET']`。

## 路由参数

`response_model`、`status_code`、`tags`、`dependencies`、`summary`、`responses`、`deprecated`、`openapi_extra` 等参数直接透传给 FastAPI，写法与原生一致：

```python
from fastapi_boot.core import Controller, Get

@Controller('/user', tags=['用户'])
class UserController:
    @Get('/all', response_model=list[str], summary='查询全部用户')
    async def get_all(self):
        return []
```

### 请求体限制参数（FastAPI 0.169 新增）

可写在方法装饰器上（只作用于该路由）或 `Controller(...)` 上（作用于整组路由）：

| 参数                  | 作用                                                                 |
| --------------------- | -------------------------------------------------------------------- |
| `strict_content_type` | 请求未带 `Content-Type` 时是否严格拒绝按 JSON 解析 body，默认 `True` |
| `max_body_size`       | 请求体大小上限（字节），`0` 表示只允许空 body，超限返回 **413**       |
| `form_limits`         | 表单解析限制：`max_fields`、`max_files`、`max_part_size`，超限返回 **400** |

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

路由级未设置时继承 Controller / app 的配置，路由级显式设置可覆盖。完整参数见[所有 API](/api/#路由装饰器通用参数)。

## Prefix：路由分组与隔离

`@Prefix` 在 Controller 内部划分路由块，可以任意层嵌套，前缀按层级拼接：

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

`@Prefix` 有两个作用：

1. **加路径前缀**，任意层嵌套；
2. **按层隔离配置**：`use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响。每层是独立的类，内层拿不到外层 Controller 的属性，需要时在内层重新声明。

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
        p = use_dep(get_p)     # 内层独立声明

        @Get('/bar2')
        def fn2(self):
            return self.p
```

### 路径拼接规则与实测边界

以下矩阵基于 **FastAPI 0.169.1 实测**（`TestClient` 实际请求验证）。

| Controller 前缀        | Prefix | endpoint | 实测最终路径             | 结论 |
| ---------------------- | ------ | -------- | ------------------------ | ---- |
| `/foo`                 | 无     | `/all`   | `/foo/all`               | ✅   |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`        | ✅   |
| `/foo`                 | `''`（仅隔离） | `/ping` | `/foo/ping`         | ✅   |
| `/user`                | 无     | `''`     | `/user`（`/user/` 也可访问） | ✅ |
| **`/api/v1`（多段）**  | 无     | `/ping`  | **`/api/v1/v1/ping`**    | ⚠️ 重复 |
| **`/a/b`（多段）**     | `/c`   | `/ping`  | **`/a/b/b/c/ping`**      | ⚠️ 重复 |
| **`''`（空前缀）**     | `/v1`  | `/ping`  | **`/ping`**（`/v1` 段丢失） | ⚠️ |
| 以 `/` 结尾            | —      | —        | 构造 Controller 时报错   | ❌ 不允许 |

**推荐写法**：

- `Controller` 的前缀只写**一个路径段**（`/user`、`/book`、`/app1`）；
- 更深的层级用 `@Prefix('/v1')`、`@Prefix('/admin')` 嵌套表达；
- 只需要隔离配置、不需要额外路径时，用无参 `@Prefix()`。

**替代方案**：确实需要多段前缀（如 `/api/v1`）时，改用链式写法 `@Controller('/api/v1').get('/ping')`，路径正确；代价是没有实例状态、不能按层隔离。

### 斜杠与重定向

`@Get('')` 注册的是 `/user`；FastAPI 默认开启 `redirect_slashes`，`/user/` 会自动 307 重定向到 `/user`。需要严格一致时可在 `Controller(..., redirect_slashes=False)` 关闭。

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

也可以作为函数视图直接挂到应用上。WebSocket 中间件见[中间件](/guide/middleware#websocket-中间件)；WebSocket 路由不会注册为 MCP 工具。

## 路由顺序与匹配

- 同一层内按**类中方法的声明顺序**注册，FastAPI 也按注册顺序匹配。静态路径要写在动态路径前面，否则 `/{name}` 会先匹配 `/all`：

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

- 不同 Controller / `@Prefix` 块最终都挂到同一个 app，注册顺序取决于 `provide_app(controllers=[...])` 的列表顺序；存在路径覆盖风险时，把更具体的路由放前面。
- 避免在不同视图里重复声明相同的 `url + method`，先注册者先生效。

## 组装

所有视图最后都要交给 `provide_app`：

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

返回标准 `FastAPI`，可继续调用 `add_middleware`、`mount`、`add_exception_handler`、`include_router` 等。

## 常见错误清单

| 现象 | 原因与处理 |
| ---- | ---------- |
| 路由 404，但代码看起来没问题 | 忘了把视图放进 `provide_app(controllers=...)` |
| 顶层 `@Get` 定义在类/函数内部 | 不会被当作顶层路由；移到模块顶层或改用类视图 |
| 嵌套类里的接口不生效 | 嵌套类必须用 `@Prefix` 装饰，且外层类被 `@Controller` 装饰 |
| 路径出现重复段 | Controller 用了多段前缀或 `prefix` 以 `/` 结尾；见[实测边界](#路径拼接规则与实测边界) |
| 静态路径返回了动态参数值 | 注册顺序问题，把静态路由移到 `/{param}` 之前 |
| 类属性拿不到注入值 | 属性写了默认值/赋值（仅写注解才会注入），或依赖未注册 |

## 最佳实践

1. 一个业务模块一个 `@Controller`，前缀保持单段；深层路径用 `@Prefix`。
2. 优先类视图；需要暴露为 MCP 工具的接口在路由装饰器外叠加 `@MCPTool()`（见 [MCP 工具](/guide/mcp)）。
3. 静态路径声明在动态路径之前；避免重复的 `url + method`。
4. 路由级限制放在最贴近的 Controller 上统一配置，个别接口再覆盖。
5. 用 `response_model` 而非裸返回 dict，获得类型化文档与出参过滤。

## 下一步

- [依赖注入](/guide/dependency-injection)：把 Service 注入到 Controller
- [公共依赖](/guide/common-dependency)：用 `use_dep` 抽取本层重复依赖
- [中间件](/guide/middleware)：给路由加 HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [所有 API](/api/#路由装饰器通用参数)：完整参数参考
