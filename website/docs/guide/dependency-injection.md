# 依赖注入

FastAPI Boot 的容器是**进程级单例**：Bean 在装饰时就创建并注册，之后所有注入点共享同一个实例。

## 注册 Bean

### Injectable

装饰一个类，把它的**实例**注册进容器：

```python
from fastapi_boot.core import Injectable

@Injectable
class UserService: ...

@Injectable('named_user_service')   # 类型 + 名字
class NamedUserService: ...
```

### Bean

装饰一个工厂函数，把**返回值**注册进容器。返回值必须有类型注解，否则注册时直接报错：

```python
from fastapi_boot.core import Bean

@Bean
def create_user() -> User:
    return User(name='foo', age=18)

@Bean('admin')
def create_admin() -> User:
    return User(name='admin', age=30)
```

## 注入依赖

### 类属性注入

类的属性只写注解、不写赋值即参与注入，无需 `__init__`。前提是该类型已注册（`@Injectable` / `@Bean`），否则装饰时抛 `InjectFailException`：

```python
@Injectable
class UserService:
    repo: UserRepo
    cache: Cache

@Controller('/user')
class UserController:
    user_service: UserService

    @Get('/all')
    async def get_all(self):
        return await self.user_service.get_all()
```

带名的 Bean 用 `Annotated` 指定名字：

```python
from typing import Annotated

@Injectable
class ReportService:
    admin: Annotated[User, 'admin']
```

注意：属性一旦写了赋值（`repo: UserRepo = None`），就不再参与注入，框架会保留你的值。

`@Controller` 的 `@Prefix` 内嵌类同样支持类属性注入，按注入时机在装饰时解析一次。

### __init__ 参数注入

需要显式控制构造过程时使用：

```python
@Injectable
class UserService:
    def __init__(self, repo: UserRepo, cache: Annotated[Cache, 'redis']):
        self.repo = repo
        self.cache = cache
```

### 直接获取

不经过装饰器，直接向容器要实例：

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

### Bean 工厂的参数注入

`@Bean` 函数的参数同样由容器解析，因此可以组合出更复杂的 Bean：

```python
@Bean('四大名著')
def four_great_books(
    b1: Annotated[Book, '三国演义'],
    b2: Annotated[Book, '水浒传'],
    b3: Annotated[Book, '红楼梦'],
    b4: Annotated[Book, '西游记'],
) -> list[Book]:
    return [b1, b2, b3, b4]


# 这个 Bean 也可以被注入
@Injectable
class Library:
    books: Annotated[list[Book], '四大名著']
```

## 三个必须知道的边界

1. **注入只发生一次**。Bean 在 `@Injectable` / `@Controller` 装饰时创建，之后替换容器里的实现不会回灌到已注入的属性上。
2. **只扫描当前类**。子类不会继承父类声明的依赖、`use_dep` 与中间件配置，需要时请在子类重新声明——这让同一套逻辑可以在不同环境里挂不同实现。
3. **依赖缺失在导入期就失败**。注解的类型没有注册时，装饰那一刻就会抛 `InjectFailException`，不会等到请求进来才 500。因此模块导入顺序即依赖顺序：先导入依赖方，再导入使用方。

如果需要**每次请求重新解析**的依赖（例如依赖 `Request`、`Header` 的值），请使用 [`use_dep`](/guide/common-dependency)，它走的是 FastAPI 的 `Depends` 机制。
