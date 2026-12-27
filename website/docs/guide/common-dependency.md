# 公共依赖

同一 Controller 的多个 endpoint 常需要同一份依赖（鉴权、分页参数、UA 等）。`use_dep` 把它提到类属性：声明一次，本层所有 endpoint 可用，值在**请求时**解析并写到 `self.<属性名>` 上。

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

效果等价于给本层每个 endpoint 都加一个 `Depends(get_ua)`，但 endpoint 签名保持干净。要点：

- 属性名就是读取时用的 `self.ua`，可以声明多个。
- 依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，不会进入 endpoint。
- HTTP 与 WebSocket 路由都适用。
- `use_cache` 与 `Depends` 的同名参数一致，默认 `True`，同一请求内重复使用同一个依赖时复用结果。

与[类属性注入](/guide/dependency-injection)的区别在时机：`use_dep` 每个请求解析一次，适合读取请求上下文；类属性注入只在初始化时解析一次，适合业务组件。

## 用 @Prefix 隔离

`@Prefix` 有两个作用：给一组路由加路径前缀，以及**按层隔离**。`use_dep`、中间件、类属性注入都只认声明所在的那一层：内层块不受外层 Controller 或外层 `@Prefix` 影响，块内声明的也不会影响外层和更深的块。每层都是独立的类实例。

常见需求是「同一前缀下，部分接口校验、部分不校验」。把其中一组放进 `@Prefix` 即可，效果取决于依赖声明在哪一层。依赖声明在块内时，块内接口校验、块外不校验：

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

依赖声明在外层时则反过来，把不需要校验的接口圈进 `@Prefix()`：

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

## 与 FastAPI Depends 的关系

`use_dep` 内部就是 `Depends(dependency=..., use_cache=...)`，因此参数校验、异常处理、缓存行为与原生 `Depends` 完全一致。区别只是声明位置从 endpoint 签名搬到了类属性，并通过 `self.xxx` 读取结果。

## 下一步

- [中间件](/guide/middleware)：与 `use_dep` 相同的按层隔离规则
- [路由与视图](/guide/routing)：`@Prefix` 的路径拼接规则
- [所有 API](/api/#use_dep)：`use_dep` 参数说明
