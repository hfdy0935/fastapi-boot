# Injectable

把类实例注册为 Bean，装饰时即创建单例。

## 签名

```python
Injectable(cls)            # 按类型注册
Injectable(name)(cls)      # 按 类型 + 名字 注册
```

## 参数

| 参数       | 类型                | 说明                                                                 |
| ---------- | ------------------- | -------------------------------------------------------------------- |
| `class_or_name` | `type \| str`  | 直接传类表示按类型注册；传字符串则返回类装饰器，按类型 + 名字注册     |

## 返回值

- `Injectable(cls)`：返回原类 `cls`。
- `Injectable(name)(cls)`：返回类装饰器，应用后返回原类。

实例在装饰时立即创建：构造参数与"只注解无赋值"的类属性会按容器中的 Bean 完成注入，随后存入进程级全局容器。

## 用法

### 注册 Bean

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### 构造参数注入

装饰 `UserService` 时，构造参数 `repo` 按类型从容器解析并传入；被依赖的 `UserRepo` 必须先注册：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserRepo:
    def all(self):
        return [{'name': '张三'}]


@Injectable
class UserService:
    def __init__(self, repo: UserRepo):
        self.repo = repo

    def list_users(self):
        return self.repo.all()
```

### 注入 Controller 并在接口中使用

`@Controller` 类中只写注解、不赋值的属性会被注入，接口通过 `self.service` 读取：

```python
from fastapi_boot.core import Controller, Get, Injectable, provide_app


@Injectable
class UserService:
    def list_users(self):
        return [{'name': '张三'}]


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def list_users(self):
        return self.service.list_users()


app = provide_app(controllers=[UserController])
```

需要按名字注入（同一类型多个实现）时，用 `Annotated[UserService, '名字']`，详见[依赖注入](/guide/dependency-injection)。

## 实现原理

整个过程都发生在**模块导入期**，按三步执行：

1. **解析依赖**：读取构造函数的参数，按类型从容器取实例；参数写成 `Annotated[T, name]` 时按“类型 + 名字”取。
2. **创建实例**：用解析出的依赖完成构造；对 `@Injectable`，构造完成后再把“只注解、无赋值”的类属性逐个补注入到实例上。
3. **注册共享**：把得到的实例以类型（或“类型 + 名字”）为 key 存入全局容器，之后的 `inject()` 和其他 Bean 的构造参数拿到的都是同一个实例。

任何一步找不到依赖都会立即抛 `InjectFailException`，所以问题在**导入期快速失败**，而不是拖到第一个请求。

容器是**进程级全局单例**，多个子应用共享同一个容器，跨子应用可直接互相注入（见[子应用](/guide/subapp)）；同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例。

## 注意

- **只扫描当前类**。子类不会继承父类的依赖、`use_dep` 与中间件配置，需要时在子类重新声明。
- **导入顺序即依赖顺序**。被依赖的 Bean 必须先注册；未被任何入口导入的模块不会注册。把模块列入 `provide_app(controllers=[...])` 可保证其被导入。
- 类属性注入只对“只声明注解、没有赋值”的属性生效；写了赋值（如 `repo: UserRepo = None`）则保留你的值、跳过注入。
- `@Bean` 工厂函数的参数同样由容器解析（见 [Bean API](/api/di/bean)）。
