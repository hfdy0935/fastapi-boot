# 公共依赖

同一 Controller 的多个接口常需要同一份依赖（鉴权、分页参数、UA、租户等）。`use_dep` 把它提到类属性：**声明一次，本层所有接口可用**，值在**请求时**解析并通过 `self.<属性名>` 读取。

它在语义上等价于给本层每个接口都加了一个 FastAPI `Depends`，但函数签名保持干净。

## 基本用法

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, Post, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/bar1')
    def fn1(self):
        return self.ua

    @Post('/bar2')
    def fn2(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

要点：

- 属性名就是读取时的 `self.ua`，可声明多个，也可加类型注解。
- 依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，行为与原生 `Depends` 一致。
- HTTP 与 WebSocket 路由都适用。
- 无参数的依赖在 MCP 侧也能执行；带参数（`Request`/`Path`/`Query`）的依赖在 MCP 直调时不执行，见 [MCP 的依赖行为](/guide/mcp#use_dep-依赖在-mcp-侧的行为)。

## 参数与生命周期

`use_dep` 的参数与 FastAPI `Depends` 一致：

| 参数             | 默认值 | 说明                                                                 |
| ---------------- | ------ | -------------------------------------------------------------------- |
| `dependency`     | —      | 依赖函数                                                             |
| `use_cache`      | `True` | 同一请求内是否缓存结果，默认复用                                     |
| `scope`          | `None` | `yield` 依赖的生命周期：`function` / `request` / `lifespan`；`lifespan` 时必须 `use_cache=True` |
| `max_concurrency` | `None` | 该依赖的最大并发执行数，对本层所有路由统一生效                       |

### `yield` 依赖的清理时机

```python
def get_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()
```

- `scope='function'`（默认）：每个请求结束后清理；
- `scope='request'`：请求上下文结束时清理；
- `scope='lifespan'`：整个应用只创建一次，关闭时清理。

### 缓存与并发

- `use_cache=True`（默认）时，同一请求内只执行一次；设为 `False` 则每次都重新执行。
- `max_concurrency` 用于限制连接池、限流接口等外部资源的并发占用。

### 共享实例的并发注意

Controller 是所有请求**共享的同一个实例**，`self.xxx` 上的请求级数据存在并发覆盖窗口：

- 同步 `def` 端点不会被其他请求插入，没有问题；
- **异步端点若在第一个 `await` 之后才读取 `self.xxx`**，并发请求可能读到别人的值（实测两个并发请求都读到了后写入者的值）。

推荐做法（实测有效）：

```python
@Get('/me')
async def me(self):
    user = self.user        # 在首个 await 之前捕获到局部变量
    await some_async_work()
    return {'uid': user.id}  # 之后只用局部变量
```

1. 在首个 `await` 之前把 `self.xxx` 赋给局部变量；
2. 或改用 FastAPI 原生 `Depends(...)` 函数参数，天然按请求隔离；
3. 同步端点没有该窗口，但会阻塞事件循环，不适合高并发 IO。

> `@Injectable` 注入的业务单例本身不应存放请求状态。该问题已列入[已知限制](/guide/#已知限制与未解决问题)。

## 用 @Prefix 按层隔离

`@Prefix` 除了加路径前缀，还能**按层隔离**：`use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响。

典型需求是「同一前缀下，部分接口需要鉴权、部分公开」。依赖声明在块内时，块内校验、块外不校验：

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Prefix, Put, use_dep


def get_p(p: str = Query()) -> str:
    if len(p) < 5:
        raise HTTPException(400, 'p 至少 5 个字符')
    return p


@Controller('/foo')
class FooController:
    @Get('/bar1')
    def fn1(self):
        # 块外：拿不到 p，也不受校验影响
        return ''

    @Prefix('/bar23')
    class Bar23:
        p: str = use_dep(get_p)

        @Post('/bar2')
        def fn2(self):
            return self.p

        @Put('/bar3')
        def fn3(self):
            return self.p
```

反过来，依赖声明在外层、只想圈出少数公开接口时，用一个无额外前缀的 `@Prefix()`：

```python
@Controller('/foo')
class FooController:
    p: str = use_dep(get_p)

    @Post('/bar2')
    def fn2(self):
        return self.p

    @Prefix()
    class Public:
        @Get('/bar1')
        def fn1(self):
            return ''
```

> 隔离只看**声明所在的类/块**，与路径字符串无关。两个块即使拼出相同 URL，配置也各自独立；但重复的 `url + method` 会导致路由叠加，见[路由顺序](/guide/routing#路由顺序与匹配)。

## 常见模式

### 鉴权与当前用户

```python
from fastapi import Header, HTTPException

def current_user(authorization: str | None = Header(default=None)):
    if not authorization:
        raise HTTPException(status_code=401, detail='Unauthorized')
    return verify_token(authorization)


@Controller('/orders')
class OrderController:
    user = use_dep(current_user)

    @Get('/mine')
    def mine(self):
        return {'uid': self.user.id}
```

### 分页参数

```python
def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}
```

### 多个依赖组合

依赖函数之间可以互相依赖，FastAPI 会自动构建依赖树；`use_dep` 只是把这棵树挂到类属性上。

## 与原生 Depends 的关系

`use_dep` 就是原生 `Depends` 的语法糖，因此参数校验、异常、缓存、`yield` 清理、并发限制等行为与原生 `Depends` 完全一致；区别只在声明位置（类属性）和读取方式（`self.xxx`）。

需要作用于整个 app 的全局依赖时，直接用 FastAPI 原生 `dependencies=[Depends(...)]`（`Controller(..., dependencies=[...])` 或返回的 app），不要为了全局作用域滥用 `use_dep`。

## use_dep 与类属性注入（DI）怎么选

两者都通过 `self.xxx` 读取，但时机和生命周期完全不同：

| 维度                | `use_dep`                              | `@Injectable` / 类属性注入             |
| ------------------- | -------------------------------------- | -------------------------------------- |
| 解析时机            | 每个**请求**（FastAPI 依赖解析）       | 导入时**一次**（容器单例）             |
| 能否访问请求上下文  | 能（`Request`/`Header`/`Query`/`Path`）| 不能（没有请求）                       |
| 生命周期            | 按 `scope`/缓存策略，可 `yield` 清理   | 进程级单例                             |
| 适合内容            | 鉴权用户、分页、UA、请求级 DB Session  | Service、Repository、配置、连接池      |
| 失败时机            | 请求进入接口前                         | 导入期立即报错                         |
| 与 FastAPI 生态     | 完全一致（OpenAPI、依赖覆盖）          | 框架自有容器，与 FastAPI 依赖独立      |

**决策树**：

```text
这个值依赖请求信息吗（Request/Header/Query/当前用户）？
├─ 是 → use_dep
└─ 否 → 是无状态/可复用的业务组件吗？
        ├─ 是 → @Injectable / @Bean（见依赖注入）
        └─ 只是固定配置/常量 → 普通类属性即可
```

两者可以叠加：`use_dep` 的依赖函数内部也可用 `Depends` 引用 `@Injectable` 单例。

## 最佳实践

1. 只在**同一层多个接口复用**时才提取 `use_dep`；单个接口专用的依赖直接写在签名里。
2. 依赖函数保持纯粹：只做解析/校验/取资源，业务逻辑放到 `@Injectable` 的 Service。
3. 鉴权类依赖放在最外层 Controller，公开接口用空 `@Prefix()` 圈出，避免逐个接口遗漏。
4. 请求级资源（连接、事务）用 `yield` 依赖并设置合适的 `scope`，确保归还。
5. MCP 工具需要的入参不要依赖 `Request` 等请求对象——MCP 侧无法解析。

## 下一步

- [中间件](/guide/middleware)：与 `use_dep` 相同的按层隔离规则
- [路由与视图](/guide/routing)：`@Prefix` 的路径拼接规则与边界
- [依赖注入](/guide/dependency-injection)：请求外的单例组件管理
- [所有 API](/api/#use_dep)：`use_dep` 参数说明
