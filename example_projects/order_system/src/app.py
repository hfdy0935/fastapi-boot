from fastapi import FastAPI


from fastapi_boot import provide_app
from src.shared.lifespan import lifespan
from src.modules.menu.controller import MenuController
from src.modules.order.controller import OrderController
from src.modules.recommend.controller import RecommendController
from src.modules.stats.controller import StatsController
from src.modules.user.controller import UserController

app, _ = provide_app(
    app=FastAPI(lifespan=lifespan),
    controllers=[
        UserController,
        MenuController,
        OrderController,
        StatsController,
        RecommendController,
    ],
)
