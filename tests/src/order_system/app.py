from fastapi import FastAPI

from fastapi_boot.core import provide_app
from src.order_system.shared.lifespan import lifespan
from src.order_system.modules.menu.controller import MenuController
from src.order_system.modules.order.controller import OrderController
from src.order_system.modules.user.controller import UserController

app = provide_app(
    app=FastAPI(lifespan=lifespan),
    controllers=[UserController, MenuController, OrderController],
)
