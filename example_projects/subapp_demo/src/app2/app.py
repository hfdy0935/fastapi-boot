from fastapi_boot.core import provide_app
from .controller import OrderController

app = provide_app(controllers=[OrderController])
