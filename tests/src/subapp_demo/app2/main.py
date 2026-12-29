from fastapi_boot.core import provide_app
from app2.controller import OrderController

app = provide_app(controllers=[OrderController])
