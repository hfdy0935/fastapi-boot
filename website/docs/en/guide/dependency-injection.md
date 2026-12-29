# Dependency Injection

The framework ships a **process-wide singleton container** for business components such as Services, Repositories and configuration. Beans are created and registered when decorated (at import time), and every injection point shares the same instance.

> Examples omit `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## What problem it solves

Native FastAPI `Depends` fits per-request dependencies that may read request context; business components (database repositories, external clients, config) usually need:

- global singletons to avoid repeated connection setup;
- automatic constructor wiring instead of hand-written `new A(new B(...))`;
- the same `self.xxx` read style as Controllers.

The container itself is the framework-owned process-wide singleton registry (a `{type: instance}` map); `@Injectable` / `@Bean` are only the entry points that instantiate the decorated class or factory result at import time and register it into that container. It works alongside FastAPI's `Depends` with distinct responsibilities (see [comparison](/en/guide/common-dependency#use_dep-vs-attribute-injection-di-how-to-choose)).

## Registering beans

### @Injectable

Decorate a class to register **an instance** of it:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService: ...


@Injectable('user_service_v2')   # type + name
class V2UserService: ...
```

- Without a name it is registered **by type**; with a name it is registered **by type + name** (multiple implementations of one interface).
- Re-registering the same type (or type+name) logs a warning and **replaces** the old instance.

See the [Injectable API](/en/api/di/injectable) for the full signature and behavior.

### @Bean

Decorate a factory function to register its **return value**. The return annotation is mandatory; otherwise decoration raises `AssertionError`:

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

Use `@Bean` for third-party classes, complex construction, or interface implementations. Factory parameters are injected by the container as well; see the [Bean API](/en/api/di/bean).

## Injecting dependencies

### Attribute injection

An attribute with **only an annotation and no assignment** participates automatically; no `__init__` needed. The type must already be registered, otherwise decoration raises `InjectFailException`:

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
    repo: UserRepo                    # inject by type
    admin: Annotated[User, 'admin']   # inject by type + name


@Controller('/user')
class UserController:
    service: UserService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name, 'users': self.service.repo.all()}
```

Supported on `@Controller` classes, nested `@Prefix` classes and `@Injectable` classes; see the [Injectable API](/en/api/di/injectable#notes) for full rules and boundaries.

### `__init__` parameter injection

Use when you want explicit control over construction. Parameters without defaults are injected by type (or `Annotated` type+name); parameters with defaults keep them; `*args` / `**kwargs` are skipped:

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

### Factory parameter injection

`@Bean` function parameters are resolved by the container, allowing composed beans:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('Three Kingdoms')
def sanguo() -> Book:
    return Book('Three Kingdoms')


@Bean('Collection')
def all_books(b1: Annotated[Book, 'Three Kingdoms']) -> list[Book]:
    return [b1]


# The produced object can itself be injected
@Injectable
class Library:
    books: Annotated[list[Book], 'Collection']
```

### Direct lookup: inject

Ask the container at any time, without decorators:

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

An unregistered type/name raises `InjectFailException`. Usable in plain functions, scripts and tests; see the [inject API](/en/api/di/inject).

For per-request values or anything needing `Request`/`Header`, use [`use_dep`](/en/guide/common-dependency); see the [comparison table](/en/guide/common-dependency#use_dep-vs-attribute-injection-di-how-to-choose). The two compose: inside a `use_dep` function you can `inject(Service)` a singleton.

## Best practices

1. **Register by interface and use names for multiple implementations** (`@Bean('redis')` / `@Bean('memory')`) so tests and production swap cleanly.
2. **Put construction in factories** for complex objects, third-party clients and config; declare dependencies as factory parameters for testability.
3. **Prefer explicit `__init__` injection** over attribute magic for IDE navigation and type checking; attribute injection is convenient for quick Controller assembly.
4. **Guarantee import order**: import all business modules centrally at entry, or drive imports through the `controllers` list.
5. **Never store request state in singletons** (current user, tenant, transaction): singletons are shared across all requests; pass request-scoped data via `use_dep` or explicit parameters.
6. **Use `@Injectable` DAOs with Tortoise decorators** — see [Tortoise Helpers](/en/guide/tortoise#working-with-dependency-injection).

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): per-request deps and `self.xxx`
- [Sub-applications](/en/guide/subapp): how the process-wide container is shared
- [Injectable API](/en/api/di/injectable) / [Bean API](/en/api/di/bean) / [inject API](/en/api/di/inject): parameters, behavior and boundaries
- [All API](/en/api/#dependency-injection): `Injectable`, `Bean`, `inject` reference
