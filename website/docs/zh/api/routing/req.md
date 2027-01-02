# Req

通用 HTTP 路由装饰器，用 `methods` 指定一个或多个 HTTP 方法。

## 签名

```python
Req(
    path: str = '',
    methods: list[str] = ['GET'],
    **kwargs,
)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

| 参数      | 类型                  | 默认值    | 说明                                   |
| --------- | --------------------- | --------- | -------------------------------------- |
| `path`    | `str`                 | `''`      | 路由路径                               |
| `methods` | `list[str]`           | `['GET']` | 允许的 HTTP 方法；可传多个             |
| 其余参数  | —                     | —         | 见[路由装饰器通用参数](./common-parameters) |

## 返回值

装饰器返回**原函数**；传入多个 `methods` 时，会为每个方法注册一条同路径路由；路由挂在 `provide_app(controllers=[...])` 时注册。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot import Controller, Req, provide_app


@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    async def handle(self, item_id: int):
        return {'id': item_id}


app, _ = provide_app(controllers=[ItemController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot import Req, provide_app


@Req('/items/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app, _ = provide_app(controllers=[handle])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot import Controller, provide_app


@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app, _ = provide_app(controllers=[handle])
```

最终路径为 `/items/{item_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- `methods` 未指定时默认 `['GET']`。
- 与 `Get` 等固定方法装饰器不同，`Req` 不限制方法数量。
- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
