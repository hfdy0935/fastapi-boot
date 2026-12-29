# 路由装饰器通用参数

`Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` 的参数与 FastAPI 路由参数一致，未知参数会原样透传给 `APIRoute`。本文是这些装饰器的完整参数总表；各 HTTP 方法页只说明方法差异。

## 参数

| 参数                                           | 类型                                      | 默认值                       | 说明                                             |
| ---------------------------------------------- | ----------------------------------------- | ---------------------------- | ------------------------------------------------ |
| `path`                                         | `str`                                     | `''`                         | 路由路径，遵循 Starlette 语法，如 `/{item_id}`   |
| `methods`                                      | `list[str]`                               | `['GET']`                    | 仅 `Req` 可显式指定；HTTP 方法装饰器固定          |
| `response_model`                               | `type \| None`                            | `None`                       | 响应模型，用于出参过滤与 OpenAPI 文档            |
| `status_code`                                  | `int \| None`                             | `None`                       | 响应状态码                                       |
| `tags`                                         | `list[str \| Enum] \| None`               | `[]`                         | OpenAPI 标签                                     |
| `dependencies`                                 | `Sequence[Depends] \| None`               | `None`                       | 路由级原生 FastAPI 依赖                           |
| `summary`                                      | `str \| None`                             | `None`                       | 接口摘要                                         |
| `description`                                  | `str \| None`                             | `None`                       | 接口详细描述                                     |
| `response_description`                          | `str`                                     | `'Successful Response'`      | 响应描述                                         |
| `responses`                                    | `dict[int \| str, dict] \| None`          | `None`                       | 额外响应声明                                     |
| `deprecated`                                   | `bool \| None`                            | `None`                       | 是否标记废弃                                     |
| `operation_id`                                 | `str \| None`                             | `None`                       | OpenAPI operationId                             |
| `response_model_include` / `exclude`          | `IncEx \| None`                           | `None`                       | 响应字段包含/排除                                 |
| `response_model_by_alias`                       | `bool`                                    | `True`                       | 是否按别名序列化                                 |
| `response_model_exclude_unset`                 | `bool`                                    | `False`                      | 排除未显式设置的字段                             |
| `response_model_exclude_defaults`              | `bool`                                    | `False`                      | 排除等于默认值的字段                             |
| `response_model_exclude_none`                   | `bool`                                    | `False`                      | 排除值为 `None` 的字段                           |
| `include_in_schema`                            | `bool`                                    | `True`                       | 是否出现在接口文档中                             |
| `response_class`                               | `type[Response]`                          | `Default(JSONResponse)`      | 默认响应类                                       |
| `name`                                         | `str \| None`                             | `None`                       | 路由名称，用于 `url_path_for`                    |
| `callbacks`                                    | `list[BaseRoute] \| None`                 | `None`                       | OpenAPI 回调路由                                 |
| `openapi_extra`                                | `dict[str, Any] \| None`                  | `None`                       | OpenAPI 扩展字段                                 |
| `generate_unique_id_function`                  | `Callable[[APIRoute], str]`               | `Default(generate_unique_id)`| operationId 生成器                               |
| `strict_content_type`                          | `bool`                                    | `Default(True)`              | 请求未带 `Content-Type` 时是否严格拒绝按 JSON 解析 body，默认 `True`；未显式设置时继承上层 |
| `max_body_size`                                | `int \| None`                             | `None`                       | 请求体大小上限（字节）；`None` 表示不限/继承，`0` 仅允许空 body，超限返回 **413** |
| `form_limits`                                  | `Any`                                     | `None`                       | 表单解析限制 dict：`max_fields` / `max_files` / `max_part_size`，超限返回 **400** |

`Controller` 实例上的 `.get(...)` / `.api_route(...)` 还额外支持 `route_class_override`（自定义 `APIRoute`）。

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
- 避免在不同视图里重复声明相同的 `url + method`，先注册者先生效，且层中间件会在多条重复路由上叠加。

## 返回值

装饰器返回**原函数本身**，不修改函数签名；它只把路由配置记录到函数上。类视图与模块顶层函数的路由在 `provide_app(...)` 时挂载；链式调用在装饰时先挂到 `Controller` 实例，再由 `provide_app` 把它包含进 app。

## 实现原理

- 装饰器只把路由配置记录到函数上并返回原函数，不改变函数签名。
- 类视图方法由 `provide_app(controllers=[...])` 统一挂载；模块顶层函数也必须传入 `provide_app(controllers=[...])` 才会挂载。
- 链式调用（如 `@Controller('/api').get('/ping')`）在装饰时先挂到 Controller 实例，再由 `provide_app` 把它包含进 app。
- 未知关键字参数原样透传给 `APIRoute`。

## 示例

```python
@Get('/users', response_model=list[UserVO], tags=['用户'], summary='查询全部用户')
async def list_users():
    ...
```

请求体限制参数可写在方法装饰器上（只作用于该路由）或 `Controller(...)` 上（作用于整组路由）：

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

## 注意

- 路径参数写法遵循 Starlette，如 `/{item_id}`；动态段与中间件路径匹配存在已知限制，见[中间件匹配规则](/guide/middleware#匹配规则)。
- 路由级请求体限制参数未设置时继承 Controller / app 的配置，路由级显式设置可覆盖。
