from contextlib import asynccontextmanager

from fastapi import FastAPI
from app1.app import app as app1
from app2.app import app as app2
from event import lifespan


@asynccontextmanager
async def root_lifespan(root_app: FastAPI):
    # mount 不会执行子 app 的 lifespan，需在这里显式进入，否则子 app 中 FastMCP 的 task group 不会初始化
    async with lifespan(root_app):
        async with app1.router.lifespan_context(app1):
            async with app2.router.lifespan_context(app2):
                yield


# 包装app
app = FastAPI(lifespan=root_lifespan)
app.mount('/app1', app1)
app.mount('/app2', app2)
