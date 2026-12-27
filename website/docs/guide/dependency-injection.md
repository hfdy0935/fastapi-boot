# 依赖注入

容器是**进程级单例**：Bean 在装饰（模块导入）时就创建并注册，之后所有注入点共享同一个实例。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## 注册 Bean

### @Injectable

装饰一个类，把它的**实例**注册进容器：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService: ...


@Injectable('user_service_v2')   # 类型 + 名字
class V2UserService: ...
```

重复注册同一类型或同一「类型 + 名字」时，容器会给出警告。

### @Bean

装饰一个工厂函数，把**返回值**注册进容器。返回值必须有类型注解，否则装饰时直接报错：

```python
from fastapi_boot.core import Bean


class User:
    def __init__(self):
        self.name = 'foo'


@Bean
def create_user() -> User:
    return User()


@Bean('admin')
def create_admin() -> User:
    return User()
```

## 注入依赖

### 类属性注入

类的属性只写注解、不写赋值即参与注入，无需 `__init__`。前提是对应类型已注册，否则装饰时抛 `InjectFailException`：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo:
    def all(self):
        return []


@Injectable
class UserService:
    repo: UserRepo                   # 按类型注入
    admin: Annotated[User, 'admin']  # 按类型 + 名字注入


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def get_all(self):
        return {'admin': self.service.admin.name, 'users': self.service.repo.all()}
```

规则：

- 属性一旦写了赋值（例如 `repo: UserRepo = None`），就不再参与注入，框架保留你的值。
- `@Controller`、`@Prefix` 内嵌类、`@Injectable` 装饰的类都支持。
- 每个类只扫描自己的 `__dict__`：子类、外层 Controller 与 `@Prefix` 内层块之间互不继承，需要时各自声明。

### `__init__` 参数注入

需要显式控制构造过程时使用。无默认值的参数按类型（或 `Annotated` 的类型 + 名字）注入，有默认值的参数直接使用默认值：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo: ...


@Injectable
class UserService:
    def __init__(self, repo: UserRepo, admin: Annotated[User, 'admin']):
        self.repo = repo
        self.admin = admin
```

### Bean 工厂的参数注入

`@Bean` 函数的参数同样由容器解析，可以组合出更复杂的 Bean：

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


# 工厂产出的对象同样可以被注入
@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### 直接获取

不经过装饰器，直接向容器要实例：

```python
from fastapi_boot.core import inject

# UserService、User 为前面示例中已注册的类型
service = inject(UserService)
admin = inject(User, 'admin')
```

类型或名字未注册时抛 `InjectFailException`。

## 三个必须知道的边界

1. **注入只发生一次**。Bean 在装饰时创建，之后替换容器里的实现不会回灌到已注入的属性上。
2. **只扫描当前类**。子类不会继承父类的依赖、`use_dep` 与中间件配置，需要时在子类重新声明——这也让同一套逻辑可以在不同环境挂不同实现。
3. **依赖缺失在导入期失败**。注解的类型没有注册时，装饰那一刻就会抛 `InjectFailException`，不会等到请求进来才 500。因此模块导入顺序即依赖顺序：先导入依赖方，再导入使用方；没有被导入的模块里的 `@Bean` / `@Injectable` 不会注册。

需要**每次请求重新解析**的依赖（例如依赖 `Request`、`Header` 的值），请使用 [`use_dep`](/guide/common-dependency)，它走的是 FastAPI 的 `Depends` 机制。

## 下一步

- [公共依赖](/guide/common-dependency)：请求级依赖与 `self.xxx` 读取
- [子应用](/guide/subapp)：进程级容器如何在多个子应用间共享
- [所有 API](/api/#依赖注入)：`Injectable`、`Bean`、`inject` 的参数
