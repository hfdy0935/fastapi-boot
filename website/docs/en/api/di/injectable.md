# Injectable

Registers a class instance as a bean; the singleton is created at decoration time.

## Signature

```python
Injectable(cls)            # register by type
Injectable(name)(cls)      # register by type + name
```

## Parameters

| Parameter         | Type             | Description                                                                                  |
| ----------------- | ---------------- | -------------------------------------------------------------------------------------------- |
| `class_or_name`   | `type \| str`   | Pass a class to register by type; pass a string to get a class decorator registering type + name |

## Return value

- `Injectable(cls)`: returns the original class `cls`.
- `Injectable(name)(cls)`: a class decorator that returns the original class after application.

The instance is created immediately at decoration time: constructor parameters and annotation-only class attributes are injected from the container, then stored in the process-wide container.

## Usage

### Registering a bean

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### Constructor injection

When `UserService` is decorated, its `repo` parameter is resolved by type and passed in; `UserRepo` must be registered first:

```python
from fastapi_boot import Injectable


@Injectable
class UserRepo:
    def all(self):
        return [{'name': 'Alice'}]


@Injectable
class UserService:
    def __init__(self, repo: UserRepo):
        self.repo = repo

    def list_users(self):
        return self.repo.all()
```

### Injecting into a Controller and using it in an endpoint

Annotation-only attributes (no assignment) of a `@Controller` class are injected; read them via `self.service` in endpoints:

```python
from fastapi_boot import Controller, Get, Injectable, provide_app


@Injectable
class UserService:
    def list_users(self):
        return [{'name': 'Alice'}]


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def list_users(self):
        return self.service.list_users()


app, _ = provide_app(controllers=[UserController])
```

To inject by name (multiple implementations of one type), use `Annotated[UserService, 'name']`; see [Dependency injection](/en/guide/dependency-injection).

## Notes

- The container is a **process-wide global singleton** shared by all apps mounted via `app.mount` (see [Sub-applications](/en/guide/subapp)); re-registering the same type (or type + name) logs a warning and **replaces** the old instance.
- **Import order is dependency order**: a missing dependency raises `InjectFailException` at decoration time (import time), not at the first request.

- **Only the current class is scanned.** Subclasses do not inherit parent dependencies, `use_dep` or middleware; redeclare when needed.
- **Import order is dependency order.** Dependencies must be registered first; modules never imported contribute no beans. Ensure business modules are imported before `provide_app` (listing them in `controllers` guarantees this).
- Attribute injection applies only to attributes with an annotation and **no class-level value**; an assignment such as `repo: UserRepo = None` means "keep my value, skip injection".
- `@Bean` factory parameters are resolved by the container as well (see [Bean API](/en/api/di/bean)).
