from fastapi import WebSocket
from fastapi_boot.core import (
    Controller,
    Get,
    Prefix,
    WS,
    use_http_middleware,
    use_ws_middleware,
)
from src.test_project.shared import BaseResp
from src.test_project.app1.modules.middleware.middleware import (
    counter_plus_one_http_middleware1,
    counter_plus_one_http_middleware2,
    scoped_http_middleware,
    counter_minus_one_websocket_middleware,
)


@Controller('/middleware', tags=['中间件'])
class MiddlewareController:
    http_middlewares = use_http_middleware(
        counter_plus_one_http_middleware1,
        counter_plus_one_http_middleware2,
    )
    ws_middlewares = use_ws_middleware(
        counter_minus_one_websocket_middleware, only_message=True
    )

    @Get('/local', response_model=BaseResp[str])
    def get_local(self):
        """HTTP 中间件接口"""
        print('endpoint /middleware/local')
        return BaseResp(data='ok')

    @WS('/websocket')
    async def ws_local(self, websocket: WebSocket):
        """WebSocket 中间件接口"""
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()

    # @Prefix 块内的中间件只作用于本层直接定义的接口，与上层隔离
    @Prefix('/scoped')
    class ScopedMiddlewareController:
        scoped_middlewares = use_http_middleware(scoped_http_middleware)

        @Get('/local', response_model=BaseResp[str])
        def get_scoped_local(self):
            """Prefix 块内中间件接口"""
            return BaseResp(data='scoped ok')
