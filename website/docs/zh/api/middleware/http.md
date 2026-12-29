# use_http_middleware

声明本层 HTTP 中间件，仅作用于同一层的接口。快速上手见 [中间件指南](/guide/middleware#http-中间件)。

## 签名

```python
use_http_middleware(
    *dispatches: Callable[[Request, Callable[[Request], Awaitable[Response]]], Any]
)
```

## 参数

| 参数         | 类型        | 说明                                                                       |
| ------------ | ----------- | -------------------------------------------------------------------------- |
| `dispatches` | 中间件函数  | 签名 `async def (request, call_next)`，必须是异步函数；可传多个              |

## 返回值

返回一个占位对象，只能作为类属性使用（通常命名为 `_`）；框架在解析类视图时收集该层中间件记录。多个中间件组成洋葱模型，**后传入的在外层**。

## 示例

在 `await call_next(request)` 的前后各打印一行，可以直观看到中间件的执行顺序：

```python
from collections.abc import Callable

from fastapi import Request
from fastapi_boot.core import (
    Controller, Get, provide_app, use_http_middleware,
)


async def mw_1(request: Request, call_next: Callable):
    print('mw1 before')
    resp = await call_next(request)  # 在此处进入内层中间件与接口
    print('mw1 after')
    return resp


async def mw_2(request: Request, call_next: Callable):
    print('mw2 before')
    resp = await call_next(request)
    print('mw2 after')
    return resp


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(mw_1, mw_2)  # 后传入的 mw_2 在外层

    @Get()
    def ping(self):
        print('endpoint')
        return 'ok'


app = provide_app(controllers=[MiddlewareController])
```

请求一次 `GET /middleware`，控制台依次输出：

```text
mw2 before
mw1 before
endpoint
mw1 after
mw2 after
```

## 执行顺序：洋葱模型

传入多个中间件时，**后传入的在外层**：

```text
request → m2 前 → m1 前 → endpoint → m1 后 → m2 后 → response
```

中间件是洋葱模型，每个中间件都在 `await call_next(request)` 处把执行权交给下一层：

```text
request
  └─ mw2 before        # await 之前：按传入顺序的逆序执行（后传入的外层先进入）
      └─ mw1 before
          └─ endpoint
      mw1 after        # await 之后：按传入顺序执行（内层先返回，外层最后收尾）
  └─ mw2 after
response
```

- **`await` 之前**（请求进入方向）：后传入的中间件先执行，即 `mw_2 → mw_1`；
- **`await` 之后**（响应返回方向）：顺序反过来，即 `mw_1 → mw_2`，此时拿到的 `resp` 是内层处理后的响应。

因此请求前的逻辑（鉴权、记录开始时间）放在 `await` 之前，响应后的逻辑（写日志、统一包装）放在 `await` 之后。

## 实现原理

- `use_http_middleware` 返回携带中间件记录的占位对象，只能作为类属性声明；框架解析类视图时收集**本层**的记录，同时记录本层直接定义接口的 `(最终路径, 请求方法)`。
- `provide_app` 时按层把记录挂载到 app 上：每个含中间件的层注册一个 `app.middleware('http')` 包装器；请求到来时去掉 `root_path`，用 `(路径, 方法)` 精确匹配，未命中则直接放行。
- 命中后按传入顺序逐层包裹 `call_next`，因此后传入的中间件位于外层，形成洋葱模型。

## 与原生中间件的区别

|              | 原生中间件                                | `use_http_middleware`                          |
| ------------ | ----------------------------------------- | ---------------------------------------------- |
| 生效范围     | 整个 app，404 等未匹配请求也会经过        | 只拦截本层声明过的接口                         |
| 声明位置     | `app.add_middleware`                      | 类属性                                         |
| 注册时机     | 需要先有 app                              | 写类属性，`provide_app` 时统一挂载             |

全局关注点（CORS、GZip、通用访问日志）直接写在 `provide_app` 返回的 app 上，两者共存、互不冲突：

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## 作用范围：按层隔离

中间件只作用于**声明所在类直接定义**的接口，与 `use_dep` 一样按层隔离：Controller 层的中间件不会拦截嵌套 `@Prefix` 块内定义的接口，`@Prefix` 块内声明的中间件也只拦截该块内直接定义的接口。每层建议只声明一次，多个函数一次传入。完整示例见[中间件指南：作用范围](/guide/middleware#作用范围按层隔离)。

## 匹配规则

层 HTTP 中间件按**最终路径 + 请求方法**精确匹配，且不区分路由属于哪个 Controller。有三个注意点：

1. **带路径参数的路由当前不生效（已知限制）**。例如路由 `/user/{name}`，实际请求 `/user/abc` 时匹配不上，中间件被静默跳过（路由本身正常）；静态路径（如 `/user/all`）正常。

   规避：参数化路由改用 FastAPI 原生的 `dependencies=[Depends(...)]`，或在 app 上注册全局中间件并自行判断路径。

2. **重复的 `url + method` 会双重生效**。两个块拼出相同路径时，双方中间件都会执行。请保证同一路径方法只声明一处。

3. **子应用按内部路径匹配**。`app.mount` 挂载的子应用会去掉挂载前缀再匹配，静态路径不受影响；动态路径的限制同样适用。

> 查询字符串不参与匹配。WebSocket 中间件按连接生效，参数化 WS 路由也正常，见 [use_ws_middleware](/api/middleware/ws#注意)。

## 注意

- 仅作用于本层声明过的接口，按最终路径与方法匹配后包裹；全局中间件请直接用 `app.add_middleware`。
- 动态路径（`{param}`）模板与实际路径不相等时不命中；重复 `url + method` 会叠加。详见上文[匹配规则](#匹配规则)。
- WebSocket 中间件使用 `use_ws_middleware`，只包裹发送方向，见 [use_ws_middleware](/api/middleware/ws)。
