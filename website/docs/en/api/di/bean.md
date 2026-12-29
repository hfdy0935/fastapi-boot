# Bean

Registers a factory function's return value as a bean; suited to third-party classes, complex construction and multiple implementations.

## Signature

```python
Bean(func)                 # register return value by annotation type
Bean(name)(func)           # register by type + name
```

## Parameters

| Parameter       | Type                    | Description                                                                                    |
| --------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `func_or_name`  | `Callable \| str`       | Pass a function to register by its return annotation; pass a string to get a function decorator |

## Return value

- `Bean(func)`: returns the original function `func`.
- `Bean(name)(func)`: a function decorator returning the original function after application.

At registration, factory parameters are injected, the function is called immediately, and the return value is registered by its **return type annotation**.

## Usage

### Registering a bean

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### Factory parameter injection

Factory parameters are resolved from the container; annotate a parameter as `Annotated[T, name]` to resolve by type + name. Dependencies must be registered first:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('Three Kingdoms')
def sanguo() -> Book:
    return Book('Three Kingdoms')


@Bean('Water Margin')
def shuihu() -> Book:
    return Book('Water Margin')


@Bean('Collection')
def all_books(
    b1: Annotated[Book, 'Three Kingdoms'],
    b2: Annotated[Book, 'Water Margin'],
) -> list[Book]:
    return [b1, b2]


@Injectable
class Library:
    books: Annotated[list[Book], 'Collection']
```

### Injecting into a Controller

A registered bean can be injected into an annotation-only attribute of an `@Injectable` class or a `@Controller`; read it via `self` in endpoints:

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

## How it works

- At decoration time (module import), the container resolves the factory function's parameters, then the factory is called immediately.
- The return value is registered in the global container by its **return type annotation**: by type without a name, or by type + name when a name is passed.
- Re-registering the same type (or type + name) logs a warning and **replaces** the old instance; the container is a process-wide singleton shared across sub-apps.
- A missing dependency at any step raises `InjectFailException` immediately (fast failure at import time).

## Notes

- A return type annotation is mandatory or decoration raises `AssertionError`.
- Like `Injectable`, factory parameters are injected from the global container; `*args` / `**kwargs` are ignored.
- Dependencies must be registered first (import order is dependency order); see the [Injectable API](/en/api/di/injectable#notes).
