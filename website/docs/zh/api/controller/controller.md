# Controller

声明一组路由的控制器，继承自 `fastapi.APIRouter`。既可装饰类（多接口视图），也可通过链式 `.get(...)` 装饰单个顶层函数。

## 签名

```python
Controller(
    prefix: str = '',
    *,
    tags=None,
    dependencies=None,
    default_response_class=Default(JSONResponse),
    responses=None,
    callbacks=None,
    routes=None,
    redirect_slashes=True,
    default=None,
    dependency_overrides_provider=None,
    route_class=APIRoute,
    on_startup=None,
    on_shutdown=None,
    lifespan=None,
    deprecated=None,
    include_in_schema=True,
    generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True,
    max_body_size=None,
    form_limits=None,
)
```

除下列参数外，其余 `APIRouter` 参数原样透传。

## 参数

| 参数                       | 类型                          | 默认值                       | 说明                                                                 |
| -------------------------- | ----------------------------- | ---------------------------- | -------------------------------------------------------------------- |
| `prefix`                   | `str`                         | `''`                         | 路径前缀，不能以 `/` 结尾（Starlette 会拒绝）；见[路由拼接规则与实测边界](/api/controller/prefix#路径拼接规则与实测边界) |
| `tags`                     | `list[str \| Enum] \| None`    | `None`                       | 本组路由的 OpenAPI 标签                                              |
| `dependencies`              | `Sequence[Depends] \| None`   | `None`                       | 本组路由的原生 FastAPI 依赖                                         |
| `default_response_class`    | `type[Response]`              | `Default(JSONResponse)`      | 默认响应类                                                           |
| `responses`                | `dict[int \| str, dict] \| None` | `None`                     | 额外响应声明                                                         |
| `deprecated`               | `bool \| None`                | `None`                       | 是否废弃本组接口                                                     |
| `include_in_schema`         | `bool`                        | `True`                       | 是否出现在接口文档                                                   |
| `redirect_slashes`         | `bool`                        | `True`                       | 是否自动重定向斜杠                                                   |
| `strict_content_type`       | `bool \| DefaultPlaceholder`  | `Default(True)`              | Content-Type 严格校验；`Default` 表示继承上层                        |
| `max_body_size`            | `int \| None`                 | `None`                       | 请求体大小上限（字节）；`None` 表示继承/不限                        |
| `form_limits`              | `Any`                         | `None`                       | 表单解析限制 dict：`max_fields` / `max_files` / `max_part_size`      |

实例方法（`.get` / `.post` / `.api_route` 等）的参数与 FastAPI 路由装饰器一致，另支持 `route_class_override`。

## 返回值

- 装饰类时：返回**原类**；同时递归解析类中的方法与 `@Prefix` 块、创建实例并登记挂载任务。
- 链式调用时：返回函数装饰器，装饰后返回**原函数**。

两种形式最终都需要把类或函数传入 `provide_app(controllers=[...])` 才会挂到 app。

## 示例

```python
from fastapi_boot.core import Controller, Get

# 装饰类（多接口）
@Controller('/user', tags=['用户'])
class UserController:
    service: UserService    # 类属性注入

    @Get('/all')
    async def get_all(self):
        ...

# 装饰单个函数（链式 FBV）
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

## 实现原理

`@Controller` 装饰类时立即递归扫描类成员：路由方法记录为挂载任务，`@Prefix` 内嵌类递归处理，类属性注入、`use_dep` 与中间件声明在实例上登记；真正的路由注册延迟到 `provide_app(controllers=[...])` 统一执行。链式写法 `@Controller('/api').get(...)` 在装饰时先把函数登记到 Controller 实例上，再由 `provide_app` 一并挂载。

## 注意

- 装饰类时会递归扫描类中的方法与 `@Prefix` 块，创建实例并挂到该 Controller 的路由上，最后由 `provide_app` 统一加入 app。
- `prefix` 不要以 `/` 结尾，否则 FastAPI 会拒绝。
- 类视图内可用 `use_dep`、`use_http_middleware`、类属性注入等按层能力；链式 FBV 是普通函数，不具备这些类级能力。
