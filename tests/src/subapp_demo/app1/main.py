from fastapi_boot.core import provide_app
from app1.controller import UserController

app = provide_app(controllers=[UserController])
