from fastapi_boot.core import provide_app
from .controller import UserController

app = provide_app(controllers=[UserController])
