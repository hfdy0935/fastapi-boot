from contextlib import asynccontextmanager
from fastapi import FastAPI
from tortoise.contrib.fastapi import RegisterTortoise

from src.order_system.config import TortoiseConfig
from src.order_system.shared.models import Dish, User

_register = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules={'models': TortoiseConfig.modules},
    generate_schemas=True,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with _register:
        await User.create(id=1, name='张三', phone='13800000000')
        await Dish.create(id=1, name='宫保鸡丁', price=28, stock=10)
        await Dish.create(id=2, name='鱼香肉丝', price=26, stock=8)
        yield
