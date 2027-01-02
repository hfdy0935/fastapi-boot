# Post

注册 `POST` 方法路由的装饰器。

## 签名

```python
Post(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)（`response_model`、`tags`、`dependencies`、`status_code`、`max_body_size` 等），与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**，不改变其签名；路由挂在 `provide_app(controllers=[...])` 时注册。

## 示例

### 作为 Controller 方法

```python
from pydantic import BaseModel
from fastapi_boot import Controller, Post, provide_app


class UserCreate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Post(status_code=201)  # 路径为 ''，最终是 POST /users
    async def create_user(self, body: UserCreate):
        return {'id': 1, **body.model_dump()}


app, _ = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from pydantic import BaseModel
from fastapi_boot import Post, provide_app


class UserCreate(BaseModel):
    name: str


@Post('/users', status_code=201)
async def create_user(body: UserCreate):
    return {'name': body.name}


app, _ = provide_app(controllers=[create_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot import Controller, provide_app


@Controller('/users').post('', status_code=201)
async def create_user():
    return {'id': 1}


app, _ = provide_app(controllers=[create_user])
```

最终路径为 `/users`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 请求体默认按 JSON 解析，`Content-Type` 校验受 `strict_content_type` 控制。
