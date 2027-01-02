from fastapi_boot import provide_app
from .src.controller import SubAppController

app, _ = provide_app(controllers=[SubAppController])
