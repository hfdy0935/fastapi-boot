# 公共依赖

同一个 Controller 里的多个 endpoint 经常需要同一个依赖（鉴权、分页参数、UA 等）。`use_dep` 把它提升到类层级，声明一次，全类可用。

## 基本用法

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, Post, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent') or ''


@Controller('/foo')
class FooController:
    ua = use_dep(get_ua)

    @Get('/bar1')
    def fn1(self):
        return self.ua

    @Post('/bar2')
    def fn2(self):
        return self.ua
```

效果等价于给该 Controller 下的每个 endpoint 都加了一个 `Depends(get_ua)`，但 endpoint 的签名保持干净。依赖在**请求时**执行，结果写到 `self.ua` 上。

这与[类属性注入](/guide/dependency-injection)的区别在于时机：`use_dep` 每个请求解析一次，适合读取请求上下文；类属性注入只在初始化时解析一次，适合业务代码组件。

## 用 Prefix 做隔离

`@Prefix` 有两个作用：给一组路由加上路径前缀，以及**按层隔离**。`use_dep`、中间件、类属性注入都只认声明所在的那一层：内层块不受外层 Controller 或外层 `@Prefix` 的影响，块内声明的也不会影响外层和更深的块。每层都是独立的类实例。

常见需求是「同一前缀下，部分接口需要校验、部分不需要」。用 `@Prefix` 把其中一组圈起来即可，圈「需要校验」的还是「不需要校验」的，取决于把依赖声明在哪一层。依赖声明在块内时：

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Put, Prefix, use_dep


def get_query_p(p: str = Query()) -> str:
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
        p = use_dep(get_query_p)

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
    p = use_dep(get_query_p)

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
