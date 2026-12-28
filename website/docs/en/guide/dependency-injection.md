# Dependency Injection

The framework ships a **process-wide singleton container** for business components such as Services, Repositories and configuration. Beans are created and registered when decorated (at import time), and every injection point shares the same instance.

> Examples omit `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## What problem it solves

Native FastAPI `Depends` fits per-request dependencies that may read request context; business components (database repositories, external clients, config) usually need:

- global singletons to avoid repeated connection setup;
- automatic constructor wiring instead of hand-written `new A(new B(...))`;
- the same `self.xxx` read style as Controllers.

`@Injectable` / `@Bean` provide this IOC layer, working alongside FastAPI's `Depends` with distinct responsibilities (see [comparison](/en/guide/common-dependency#use_dep-vs-attribute-injection-di-how-to-choose)).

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
- The instance is created immediately at decoration time, so beans are **startup singletons** and constructor parameters are resolved automatically too.
- Re-registering the same type (or type+name) logs a warning and **replaces** the old instance.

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

Use `@Bean` for third-party classes, complex construction, or interface implementations. Factory parameters are injected by the container as well.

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

- Only attributes with an annotation and **no class-level value** are injected. An assignment such as `repo: UserRepo = None` means "keep my value, skip injection".
- Supported on `@Controller` classes, nested `@Prefix` classes and `@Injectable` classes.
- Each class scans only its **own** declared attributes: **subclasses, outer Controllers and `@Prefix` blocks do not inherit**; declare what you need in each.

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


# The produced object can itself be injected
@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### Direct lookup: inject

Ask the container at any time, without decorators:

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

An unregistered type/name raises `InjectFailException`. Usable in plain functions, scripts and tests.

## Three boundaries to know

1. **Injection happens once.** Beans are created at decoration; later replacing the container implementation does not update attributes already injected. To swap implementations at runtime, inject a delegating wrapper or call `inject()` dynamically.
2. **Only the current class is scanned.** Subclasses do not inherit parent dependencies, `use_dep` or middleware; redeclare when needed. This lets a shared base logic bind different implementations per environment.
3. **Missing dependencies fail at import; import order is dependency order.** Dependencies must be registered first; modules never imported contribute no beans. Ensure business modules are imported before `provide_app` (listing them in `controllers` guarantees this).

The container is a **process-wide global singleton** shared by all apps mounted via `app.mount`, so cross-sub-app injection works (see [Sub-applications](/en/guide/subapp)). Tests needing isolation can call the container's `clear()` and re-register (testing only).

## Division of work with use_dep

| Dimension           | DI container (this page)           | use_dep (per-request)              |
| ------------------- | ---------------------------------- | ----------------------------------|
| Resolution timing   | Once at import                     | Every request                      |
| Singleton/lifecycle | Process-wide                       | By `scope`, can `yield`           |
| Request context     | Unavailable                        | `Request` etc. available           |
| Typical content     | Service / Repo / pool / config     | Current user, pagination, request session |
| Missing dependency  | Import-time error                  | Request-time FastAPI validation   |

Use [`use_dep`](/en/guide/common-dependency) for per-request values or anything needing `Request`/`Header`. The two compose: inside a `use_dep` function you can `inject(Service)` a singleton or use ordinary `Depends`.

## Best practices

1. **Register by interface and use names for multiple implementations** (`@Bean('redis')` / `@Bean('memory')`) so tests and production swap cleanly.
2. **Put construction in factories** for complex objects, third-party clients and config; declare dependencies as factory parameters for testability.
3. **Prefer explicit `__init__` injection** over attribute magic for IDE navigation and type checking; attribute injection is convenient for quick Controller assembly.
4. **Guarantee import order**: import all business modules centrally at entry, or drive imports through the `controllers` list.
5. **Never store request state in singletons** (current user, tenant, transaction) — concurrency cross-talk; use `use_dep` or pass explicitly. Note that `use_dep` also writes onto the shared Controller instance, so async endpoints should read it before the first `await` (see [Shared Dependencies](/en/guide/common-dependency#concurrency-on-the-shared-instance)).
6. **Use `@Injectable` DAOs with Tortoise decorators** — see [Tortoise Helpers](/en/guide/tortoise#working-with-dependency-injection).

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): per-request deps and `self.xxx`
- [Sub-applications](/en/guide/subapp): how the process-wide container is shared
- [All API](/en/api/#dependency-injection): `Injectable`, `Bean`, `inject` reference
