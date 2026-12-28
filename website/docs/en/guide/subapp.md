# Sub-applications

Larger services are often split into sub-applications by business domain, with the root app only responsible for mounting. This uses FastAPI's native `mount`; the dependency container is **shared process-wide**, so sub-applications can inject from each other directly.

## Directory Structure

```
.
├── main.py
└── modules
    ├── user1
    │   ├── app.py
    │   └── controller.py
    └── user2
        ├── app.py
        └── controller.py
```

## Root App

The root app can be a plain `FastAPI` instance or one returned by `provide_app`:

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
```

## Sub-applications

Each sub-application still assembles its own Controllers with `provide_app`:

```python
# modules/user1/app.py
from fastapi_boot.core import provide_app
from modules.user1.controller import UserController

app = provide_app(controllers=[UserController])
```

```python
# modules/user1/controller.py
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'user1'
```

Sub-application routes carry the mount prefix, e.g. `GET /user1/user`.

[Middleware](/en/guide/middleware) declared on a sub-application matches its internal path; the mount prefix does not affect matching.

## Sharing Dependencies

Beans registered in a sub-application are visible to the whole process, so a service `@Injectable` in `user1` can be injected directly into a Controller in `user2`:

```python
# modules/user1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'user1'
```

```python
# modules/user2/controller.py
from fastapi_boot.core import Controller, Get
from modules.user1.service import UserService


@Controller('/user')
class User2Controller:
    service: UserService

    @Get()
    def fn(self):
        return 'user2'
```

Access it via `self.service.greet()`. The prerequisite is that the `user1` module has already been imported — dependency order is import order, and missing dependencies raise `InjectFailException` immediately at decoration time.

## Next Steps

- [Tortoise Helpers](/en/guide/tortoise): use database helpers in sub-applications
- [All API](/en/api/#provide_app): `provide_app` parameter reference
