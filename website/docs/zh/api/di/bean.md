# Bean

把工厂函数的返回值注册为 Bean，适合第三方类、复杂初始化与多实现。

## 签名

```python
Bean(func)                 # 返回值按返回注解类型注册
Bean(name)(func)           # 按 类型 + 名字 注册
```

## 参数

| 参数       | 类型                        | 说明                                                                 |
| ---------- | --------------------------- | -------------------------------------------------------------------- |
| `func_or_name` | `Callable \| str`       | 直接传函数表示按返回注解注册；传字符串则返回函数装饰器，按类型 + 名字注册 |

## 返回值

- `Bean(func)`：返回原函数 `func`。
- `Bean(name)(func)`：返回函数装饰器，应用后返回原函数。

注册时会注入工厂函数的参数并立即执行，再把返回值按**返回类型注解**注册。

## 用法

### 注册 Bean

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### 工厂参数注入

工厂函数的参数由容器解析；参数写成 `Annotated[T, name]` 时按“类型 + 名字”注入，被依赖的 Bean 必须先注册：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('三国演义')
def sanguo() -> Book:
    return Book('三国演义')


@Bean('水浒传')
def shuihu() -> Book:
    return Book('水浒传')


@Bean('合集')
def all_books(
    b1: Annotated[Book, '三国演义'],
    b2: Annotated[Book, '水浒传'],
) -> list[Book]:
    return [b1, b2]


@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### 注入 Controller

注册好的 Bean 可注入到 `@Injectable` 类或 `@Controller` 的注解属性中，接口通过 `self` 读取：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable, provide_app


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class AdminService:
    admin: Annotated[User, 'admin']


@Controller('/user')
class UserController:
    service: AdminService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name}


app = provide_app(controllers=[UserController])
```

## 实现原理

- 装饰时（模块导入期）先由容器解析工厂函数的参数，再立即调用工厂函数。
- 返回值按**返回类型注解**注册进全局容器：不传名字按类型注册，传名字按“类型 + 名字”注册。
- 同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例；容器为进程级全局单例，多个子应用共享。
- 任何一步找不到依赖都会立即抛 `InjectFailException`（导入期快速失败）。

## 注意

- 返回值必须有类型注解，否则装饰时抛出 `AssertionError`。
- 与 `Injectable` 一样，工厂参数从全局容器注入；`*args` / `**kwargs` 会被忽略。
- 被依赖的 Bean 必须先注册（导入顺序即依赖顺序），详见 [Injectable API](/api/di/injectable#注意)。
