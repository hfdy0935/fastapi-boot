from fastapi_boot import provide_app
from .controller import OrderController

app, _ = provide_app(controllers=[OrderController])
