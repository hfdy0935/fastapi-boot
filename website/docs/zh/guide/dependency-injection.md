# 依赖注入

框架自带一个**进程级单例容器**，负责管理 Service、Repository、配置等业务组件。Bean 在模块导入时创建并注册，之后所有注入点共享同一个实例。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## 它解决什么问题

原生 FastAPI 的 `Depends` 适合“每个请求解析一次、可访问请求上下文”的依赖；而业务组件（数据库 Repository、外部客户端、配置）通常希望：

- 全局单例，避免重复初始化连接；
- 构造时自动装配依赖，不用手写嵌套 `new`；
- 与 Controller 的 `self.xxx` 读取方式统一。

`@Injectable` / `@Bean` 就是这一层的 IOC 容器，与 FastAPI 的 `Depends` 并行存在、各司其职（对比见[公共依赖](/guide/common-dependency#use_dep-与类属性注入di怎么选)）。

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

- 不传名字时按**类型**注册；传名字时按 **类型 + 名字** 注册（用于同一接口的多个实现）。
- Bean 在装饰时立即创建，构造函数的参数也由容器解析。
- 同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例。

### @Bean

装饰一个工厂函数，把**返回值**注册进容器。返回值必须有类型注解：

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

`@Bean` 适合第三方类、需要复杂初始化的对象、接口的多实现。工厂函数的参数同样由容器注入。

## 注入依赖

### 类属性注入

类的属性**只写注解、不写赋值**即参与注入，无需手写 `__init__`。对应类型未注册时，导入期就会报错：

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
    admin: Annotated[User, 'admin']   # 按类型 + 名字注入


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def get_all(self):
        return {'admin': self.service.admin.name, 'users': self.service.repo.all()}
```

规则：

- 只有“只声明注解、没有赋值”的属性才会注入；写了赋值（如 `repo: UserRepo = None`）则保留你的值、跳过注入。
- `@Controller` 类、`@Prefix` 内嵌类、`@Injectable` 类都支持。
- 每个类只声明自己的依赖，**子类、外层 Controller、`@Prefix` 内层块之间互不继承**，需要时各自声明。

### `__init__` 参数注入

无默认值的构造参数按类型（或 `Annotated` 的类型 + 名字）注入；有默认值的参数直接使用默认值：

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

`@Bean` 函数的参数同样由容器解析：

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

### 直接获取：inject

不经过装饰器，随时向容器要实例：

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

类型或名字未注册时抛 `InjectFailException`，也可在普通函数、脚本、测试中使用。

## 它是怎么工作的

一句话：装饰时立即按类型/名字解析构造参数并创建实例，之后把实例以类型（或类型 + 名字）登记到全局容器；类属性注入则在实例创建后补上“只注解无赋值”的字段。因此依赖缺失会在**导入期快速失败**，而不是等到第一个请求。

## 三个必须知道的边界

1. **注入只发生一次**。Bean 创建后，即使替换容器里的实现，已经注入到其他对象上的引用仍是旧的。需要运行时切换时，注入一个“可委托”的包装对象，或用 `inject()` 动态获取。
2. **只扫描当前类**。子类不会继承父类的依赖、`use_dep` 与中间件配置，需要时在子类重新声明。
3. **导入顺序即依赖顺序**。被依赖的 Bean 必须先注册；未被任何入口导入的模块不会注册。把模块列入 `provide_app(controllers=[...])` 可保证其被导入。

容器是**进程级全局单例**，多个子应用共享同一个容器，跨子应用可直接互相注入（见[子应用](/guide/subapp)）；测试时可用容器的 `clear()` 清空后重新注册。

## 与 use_dep 的分工

| 维度                | DI 容器（本章）                | use_dep（请求级）            |
| ------------------- | ------------------------------ | ---------------------------- |
| 解析时机            | 导入期一次                     | 每请求                       |
| 生命周期            | 进程级单例                     | 按 `scope`，可 `yield`       |
| 请求上下文          | 不可用                         | 可用 `Request` 等            |
| 典型内容            | Service / Repo / 连接池 / 配置 | 当前用户、分页、请求级 Session |
| 未找到依赖          | 导入期报错                     | 请求期报错（FastAPI 校验）   |

需要每次请求重新解析或依赖 `Request`/`Header` 的值时，使用 [`use_dep`](/guide/common-dependency)；两者可以组合，请求级依赖函数内部可用 `inject(Service)` 取单例。

## 最佳实践

1. **面向接口注册、按名字区分多实现**，方便在测试与生产间切换。
2. **复杂初始化放进 `@Bean` 工厂函数**，第三方客户端、配置读取都适合。
3. **优先显式构造函数注入**，IDE 跳转与类型检查更友好；类属性注入适合快速组装 Controller。
4. **在应用入口集中导入业务模块**，或统一通过 `controllers` 列表驱动导入。
5. **不要把请求状态放进单例**（用户、租户、事务）；`use_dep` 写入共享 Controller 实例，异步端点注意在首个 `await` 前读取（见[公共依赖](/guide/common-dependency#共享实例的并发注意)）。
6. **DAO 用 `@Injectable` + Tortoise 装饰器方法**，见 [Tortoise 工具](/guide/tortoise#与依赖注入配合)。

## 下一步

- [公共依赖](/guide/common-dependency)：请求级依赖与 `self.xxx` 读取
- [子应用](/guide/subapp)：进程级容器如何在多个子应用间共享
- [所有 API](/api/#依赖注入)：`Injectable`、`Bean`、`inject` 的参数与行为
