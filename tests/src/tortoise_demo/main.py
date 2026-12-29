from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from tortoise.contrib.fastapi import RegisterTortoise

from fastapi_boot.core import provide_app
from src.config import TortoiseConfig
from src.controller import UserController

_register = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules={'models': TortoiseConfig.modules},
    generate_schemas=True,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with _register:
        yield


app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])

if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
