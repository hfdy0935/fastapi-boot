# Prefix

在 `Controller` 内部划分隔离块的类装饰器，可任意层嵌套。

## 签名

```python
Prefix(prefix: str = '')
```

## 参数

| 参数       | 类型  | 默认值 | 说明                                                                 |
| ---------- | ----- | ------ | -------------------------------------------------------------------- |
| `prefix`   | `str` | `''`   | 块内公共路径前缀；空串只做配置隔离，不增加路径                       |

## 返回值

类装饰器，返回**原类**；同时把前缀记录到类上，供 `Controller` 解析时递归拼接路径与划分配置层。

## 示例

### 基本嵌套

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

最终路径为 `/admin/v1/ping`。

### 按层隔离配置

`@Prefix` 装饰的每个块都是**独立的类**：`use_dep`、中间件、类属性注入只收集声明所在层的类成员，内外层互不影响，也不会跨层继承。

隔离是**双向**的，哪边需要就放哪边：

| 只有某层需要的东西 | 放在哪 | 效果 |
| ------------------ | ------ | ---- |
| 路径参数校验（如 `user_id`）、身份校验等依赖 | 需要的那个 `@Prefix` 块里 | 本层接口自动带上；块外接口不解析、不校验 |
| 修改响应头、计时、日志等中间件 | 需要的那个 `@Prefix` 块里 | 只拦截本层直接定义的接口 |
| 外层所有接口都要的公共依赖 | 外层 Controller 类上 | 外层接口都有；内层不继承，内层接口不会带上 |

内层拿不到外层的类属性，确实需要时在内层重新声明。

```python
from collections.abc import Callable
from typing import Annotated

from fastapi import Header, HTTPException, Path, Request, Response
from fastapi_boot import Controller, Get, Prefix, use_dep, use_http_middleware


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
) -> int:
    """身份校验：只有需要登录的接口才要"""
    if not authorization:
        raise HTTPException(status_code=401, detail='unauthorized')
    return int(authorization)


def get_user_id(user_id: int = Path(ge=1)) -> int:
    """路径参数校验：只有带 user_id 的接口才要"""
    return user_id


async def add_timing_header_middleware(request: Request, call_next: Callable):
    """修改响应头/计时：只给需要它的块"""
    response: Response = await call_next(request)
    response.headers['X-Timing'] = '1'
    return response


@Controller('/orders')
class OrderController:
    # 列表查询：不需要登录，也没有路径参数，不声明任何依赖和中间件
    @Get('/')
    def list_orders(self):
        return []

    # 写操作：只有这一块需要登录校验，use_dep 声明在块内
    @Prefix('/account')
    class Account:
        user_id = use_dep(get_current_user)

        @Get('/mine')
        def my_orders(self):
            return {'user_id': self.user_id}

    # 只有这类接口需要 user_id 路径参数校验 + 响应头中间件：单独一层，和外层分开
    @Prefix()
    class Detail:
        user_id = use_dep(get_user_id)
        _ = use_http_middleware(add_timing_header_middleware)

        @Get('/{user_id}')
        def get_order(self):
            return {'user_id': self.user_id}

        # 同一层再声明一次 use_dep 的接口：共用本层的 user_id 路径参数校验
        @Get('/{user_id}/items')
        def list_order_items(self):
            return {'user_id': self.user_id}
```

- `GET /orders/`：不校验登录、不接受路径参数、不经过响应头中间件。
- `GET /orders/account/mine`：需要 `Authorization`，缺失时返回 401。
- `GET /orders/{user_id}`：校验路径参数 `user_id`（不合法返回 422），响应带 `X-Timing`。
- `GET /orders/{user_id}/items`：和上面同一个接口共用这一层声明的 `user_id` 校验。
- 反过来也一样：把鉴权放在外层 Controller，只把少数公开接口圈进无参 `@Prefix()` 块，它们就不受影响。

依赖函数里用 `Request`、`Depends`、`Header`、`Query`、`Path` 都可以，隔离规则与依赖怎么写无关。

## 注意

- 路径直接拼接：最终路径为 `/admin/v1/ping`。
- `use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响：内层需要的下沉到 `@Prefix` 块，外层需要的留在 Controller 类上；内层拿不到外层 Controller 的属性，需要时在内层重新声明（见[按层隔离配置](#按层隔离配置)）。
- 无参 `@Prefix()` 只用于隔离配置（依赖/中间件/注入按层独立），不增加路径。
- Controller 的 `prefix` 不能以 `/` 结尾，否则构造 Controller 时报错（Starlette 拒绝）。
- 空前缀 Controller（`''`）与空路径 endpoint（`''`）同时出现会被 FastAPI 拒绝：prefix 与 path 不能同时为空。
- 重复声明相同的 `url + method` 时先注册者先生效，且层中间件会在多条重复路由上叠加，应避免。
