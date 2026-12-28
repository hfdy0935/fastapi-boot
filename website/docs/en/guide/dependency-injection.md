# Dependency Injection

The container is a **process-level singleton**: Beans are created and registered at decoration time (module import), and every injection point shares the same instance afterwards.

> Examples in this chapter omit the `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## Registering Beans

### @Injectable

Decorates a class and registers its **instance** in the container:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService: ...


@Injectable('user_service_v2')   # type + name
class V2UserService: ...
```

The container warns when the same type or the same "type + name" is registered repeatedly.

### @Bean

Decorates a factory function and registers its **return value**. The return value must have a type annotation, otherwise decoration fails immediately:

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

## Injecting Dependencies

### Class-attribute injection

An annotated class attribute with no assignment participates in injection without any `__init__`. The corresponding type must be registered, otherwise `InjectFailException` is raised at decoration time:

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
    repo: UserRepo                   # inject by type
    admin: Annotated[User, 'admin']  # inject by type + name


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def get_all(self):
        return {'admin': self.service.admin.name, 'users': self.service.repo.all()}
```

Rules:

- Once an attribute has an assignment (e.g. `repo: UserRepo = None`), it no longer participates in injection and the framework keeps your value.
- Supported on `@Controller`, nested `@Prefix` classes, and `@Injectable` classes.
- Each class only scans its own `__dict__`: subclasses, outer Controllers, and inner `@Prefix` blocks do not inherit from each other — declare what you need on each class.

### `__init__` parameter injection

Use this when you need explicit control over construction. Parameters without defaults are injected by type (or by the type + name in `Annotated`); parameters with defaults use the default directly:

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

### Parameter injection in Bean factories

Parameters of `@Bean` functions are also resolved by the container, allowing you to compose more complex Beans:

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


# Objects produced by factories can themselves be injected
@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### Direct lookup

Get an instance from the container directly without decorators:

```python
from fastapi_boot.core import inject

# UserService and User are types registered in the examples above
service = inject(UserService)
admin = inject(User, 'admin')
```

`InjectFailException` is raised when the type or name is not registered.

## Three Boundaries to Know

1. **Injection happens only once.** Beans are created at decoration time; replacing an implementation in the container later does not propagate into already-injected attributes.
2. **Only the current class is scanned.** Subclasses do not inherit dependencies, `use_dep`, or middleware configuration from their parent. Redeclare them when needed — this also lets the same logic use different implementations in different environments.
3. **Missing dependencies fail at import time.** If an annotated type is not registered, `InjectFailException` is raised at decoration time, not when a request arrives and triggers a 500. Module import order is therefore the dependency order: import dependents after their dependencies; `@Bean` / `@Injectable` in modules that are never imported are not registered.

For dependencies that must be **re-resolved per request** (e.g. values from `Request` or `Header`), use [`use_dep`](/en/guide/common-dependency), which goes through FastAPI's `Depends` mechanism.

## Next Steps

- [Common Dependencies](/en/guide/common-dependency): request-scoped dependencies and reading via `self.xxx`
- [Sub-applications](/en/guide/subapp): how the process-level container is shared across sub-apps
- [All API](/en/api/#dependency-injection): parameters of `Injectable`, `Bean`, and `inject`
