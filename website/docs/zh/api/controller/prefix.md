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

`@Prefix` 装饰的每个块都是**独立的类**：`use_dep`、中间件、类属性注入只收集声明所在层的类成员，内外层互不影响，也不会跨层继承；内层拿不到外层 Controller 的属性，需要时在内层重新声明。

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep, Injectable


@Injectable
class GreetingService:
    def greet(self, name: str) -> str:
        return f'hello {name}'


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)
    svc: GreetingService        # 类属性注入：只写注解，不赋值

    @Get('/bar1')
    def fn1(self):
        return {'p': self.p, 'greet': self.svc.greet('outer')}

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # 内层独立声明
        svc: GreetingService   # 内层同样需独立声明，否则访问不到

        @Get('/bar2')
        def fn2(self):
            return {'p': self.p, 'greet': self.svc.greet('inner')}
```

## 路径拼接规则与实测边界

以下矩阵基于 **FastAPI 0.169.1 实测**（`TestClient` 实际请求验证）。

| Controller 前缀        | Prefix | endpoint | 实测最终路径             | 结论 |
| ---------------------- | ------ | -------- | ------------------------ | ---- |
| `/foo`                 | 无     | `/all`   | `/foo/all`               | ✅   |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`        | ✅   |
| `/foo`                 | `''`（仅隔离） | `/ping` | `/foo/ping`         | ✅   |
| `/user`                | 无     | `''`     | `/user`（`/user/` 也可访问） | ✅ |
| `/api/v1`             | 无     | `/ping`  | `/api/v1/ping`           | ✅   |
| `/a/b`                 | `/c`   | `/ping`  | `/a/b/c/ping`            | ✅   |
| `''`（空前缀）         | `/v1`  | `/ping`  | `/v1/ping`               | ✅   |
| `''`（空前缀）         | 无     | `/ping`  | `/ping`                  | ✅   |
| `/foo`                 | `/admin/v1` | `/ping` | `/foo/admin/v1/ping` | ✅   |
| `''`（空前缀）         | 无     | `''`     | —                        | ❌ FastAPI 拒绝：prefix 与 path 不能同时为空 |
| 以 `/` 结尾            | —      | —        | 构造 Controller 时报错   | ❌ Starlette 拒绝 |

**深层路径**：当每层需要各自的依赖或中间件时，用嵌套 `@Prefix('/v1')` 表达深层结构；只需要隔离配置、不需要额外路径时，用无参 `@Prefix()`。

## 注意

- 路径直接拼接：最终路径为 `/admin/v1/ping`。
- `use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响；内层拿不到外层 Controller 的属性，需要时在内层重新声明（见[按层隔离配置](#按层隔离配置)）。
- 无参 `@Prefix()` 只用于隔离配置（依赖/中间件/注入按层独立），不增加路径。
- Controller 的 `prefix` 不能以 `/` 结尾，否则构造 Controller 时报错（Starlette 拒绝）。
- 空前缀 Controller（`''`）与空路径 endpoint（`''`）同时出现会被 FastAPI 拒绝：prefix 与 path 不能同时为空。
- 重复声明相同的 `url + method` 时先注册者先生效，且层中间件会在多条重复路由上叠加，应避免。
