# Common Dependencies

Multiple endpoints of the same Controller often need the same dependency (auth, pagination parameters, User-Agent, etc.). `use_dep` lifts it into a class attribute: declare once, and every endpoint on that layer can use it. The value is resolved **at request time** and written to `self.<attribute name>`.

## Basic Usage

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

This is equivalent to adding `Depends(get_ua)` to every endpoint on the layer, while keeping endpoint signatures clean. Key points:

- The attribute name is what you read via `self.ua`; you can declare several.
- Exceptions raised by the dependency (such as `HTTPException`) fail the request directly without entering the endpoint.
- Works for both HTTP and WebSocket routes.
- `use_cache` matches the same-named `Depends` parameter, defaulting to `True`, so a dependency reused within one request is cached.

The difference from [class-attribute injection](/en/guide/dependency-injection) is timing: `use_dep` resolves once per request and suits request context; class-attribute injection resolves once at initialization and suits business components.

## Isolating with @Prefix

`@Prefix` serves two purposes: adding a path prefix to a group of routes, and **per-layer isolation**. `use_dep`, middleware, and class-attribute injection only recognize the layer where they are declared. Inner blocks are unaffected by the outer Controller or outer `@Prefix`, and declarations inside a block do not affect outer or deeper blocks. Each layer is an independent class instance.

A common need is "some endpoints under the same prefix require validation while others do not". Put one group inside a `@Prefix`; the effect depends on where the dependency is declared. When declared inside the block, endpoints inside are validated and those outside are not:

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Prefix, Put, use_dep


def get_p(p: str = Query()) -> str:
    if len(p) < 5:
        raise HTTPException(400, 'p must be at least 5 characters')
    return p


@Controller('/foo')
class FooController:
    @Get('/bar1')
    def fn1(self):
        # Outside the block: p is unavailable and validation does not apply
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

When the dependency is declared on the outer layer, do the opposite and wrap the public endpoints in `@Prefix()`:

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

## Relationship to FastAPI Depends

Internally, `use_dep` is just `Depends(dependency=..., use_cache=...)`, so parameter validation, exception handling, and caching behave exactly like native `Depends`. The only difference is that the declaration moves from the endpoint signature to a class attribute, and the result is read via `self.xxx`.

## Next Steps

- [Middleware](/en/guide/middleware): the same per-layer isolation rules as `use_dep`
- [Routing & Views](/en/guide/routing): `@Prefix` path concatenation rules
- [All API](/en/api/#use_dep): `use_dep` parameter reference
