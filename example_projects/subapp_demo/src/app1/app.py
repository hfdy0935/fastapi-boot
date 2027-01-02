from fastapi_boot import provide_app
from .controller import UserController

app, _ = provide_app(controllers=[UserController])
