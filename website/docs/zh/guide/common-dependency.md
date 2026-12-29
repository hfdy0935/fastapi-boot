# 公共依赖

同一 Controller 的多个接口常需要同一份依赖（鉴权、分页参数、UA、租户等）。`use_dep` 把它提到类属性：**声明一次，本层所有接口可用**，值在**请求时**解析并通过 `self.<属性名>` 读取。

它在语义上等价于给本层每个接口都加了一个 FastAPI `Depends`，但函数签名保持干净。

## 基本用法

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

要点：

- 属性名就是读取时的 `self.ua`，可声明多个，也可加类型注解。
- 依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，行为与原生 `Depends` 一致。
- HTTP 与 WebSocket 路由都适用。

完整签名与参数（`use_cache`、`scope`、`max_concurrency` 等）见 [use_dep API](/api/di/use-dep)。

## 用 @Prefix 按层隔离

`@Prefix` 除了加路径前缀，还能**按层隔离**：`use_dep` 只作用于声明所在的那一层，内外层互不影响。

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

> 隔离只看**声明所在的类/块**，与路径字符串无关。两个块即使拼出相同 URL，配置也各自独立；但重复的 `url + method` 会导致路由叠加。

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

把分页换算封装成依赖函数，用 `use_dep` 挂到类属性，接口里通过 `self.page_info` 读取：

```python
from fastapi import Query
from fastapi_boot.core import Controller, Get, use_dep


def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}


@Controller('/books')
class BookController:
    page_info = use_dep(pagination)

    @Get('/')
    async def list_books(self):
        return self.page_info
```

`GET /books/` 返回 `{'offset': 0, 'limit': 20}`；`GET /books/?page=2&size=10` 返回 `{'offset': 10, 'limit': 10}`。`page < 1` 或 `size` 超出 1~100 时由 FastAPI 自动返回 422。

### 多个依赖组合

依赖函数之间可以互相依赖，FastAPI 会自动构建依赖树；`use_dep` 只是把这棵树挂到类属性上。

## 与原生 Depends 的关系

`use_dep` 只是原生 `Depends` 的语法糖，底层复用 FastAPI 的依赖解析，行为完全一致；仅声明位置（类属性）与读取方式（`self.xxx`）不同，详见 [use_dep API](/api/di/use-dep)。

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

## 最佳实践

1. **只在同一层多个接口复用时才提取 `use_dep`**；单个接口专用的依赖直接写在函数签名里，与原生 `Depends` 一样。
2. **依赖函数只负责解析、校验和取资源**，不写业务逻辑；业务逻辑放到 `@Injectable` 的 Service。
3. **请求级资源用 `yield` 依赖管理**（数据库连接、事务），并按生命周期选择合适的 `scope`，确保资源被归还。
4. **鉴权等横切逻辑集中声明在最外层 Controller**，公开接口用无额外前缀的空 `@Prefix()` 圈出，避免逐个接口遗漏。
5. **不要修改 `@Controller` 装饰类上的变量**：该类的实例在请求间共享，`self.xxx = ...` 会被并发请求覆盖。endpoint 只调用注入的依赖。

## 下一步

- [中间件](/guide/middleware)：与 `use_dep` 相同的按层隔离规则
- [路由与视图](/guide/routing)：`@Prefix` 的路径拼接规则与边界
- [依赖注入](/guide/dependency-injection)：请求外的单例组件管理
- [所有 API](/api/di/use-dep)：`use_dep` 参数说明
