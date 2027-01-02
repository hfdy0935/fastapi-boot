from fastapi import WebSocket
from fastapi_boot import (
    Controller,
    Get,
    Prefix,
    WS,
    use_http_middleware,
    use_ws_middleware,
)
from shared import BaseResp
from .middleware import (
    counter_plus_one_http_middleware1,
    counter_plus_one_http_middleware2,
    scoped_http_middleware,
    counter_minus_one_websocket_middleware,
    counter_minus_two_websocket_middleware,
)


@Controller('/middleware', tags=['中间件'])
class MiddlewareController:
    # 只有 /local 需要这两条 HTTP 中间件：按需放进 Prefix 块
    @Prefix()
    class WithHttpMiddleware:
        http_middlewares = use_http_middleware(
            counter_plus_one_http_middleware1,
            counter_plus_one_http_middleware2,
        )

        @Get('/local', response_model=BaseResp[str])
        def get_local(self):
            """HTTP 中间件接口"""
            print('endpoint /middleware/local')
            return BaseResp(data='ok')

    # 只有 /websocket 需要这两条 WS 中间件：按需放进 Prefix 块
    @Prefix()
    class WithWsMiddleware:
        # only_message=True：仅发送消息时进入中间件
        ws_middlewares = use_ws_middleware(
            counter_minus_one_websocket_middleware, only_message=True
        )
        # only_message=False（默认）：accept/send/close 等全部事件都会进入
        ws_middlewares_all = use_ws_middleware(
            counter_minus_one_websocket_middleware, only_message=False
        )

        @WS('/websocket')
        async def ws_local(self, websocket: WebSocket):
            """WebSocket 中间件接口（only_message=True）"""
            await websocket.accept()
            await websocket.send_json({"msg": "Hello WebSocket"})
            await websocket.close()

    # @Prefix 块内的中间件只作用于本层直接定义的接口，与上层隔离
    @Prefix('/scoped')
    class ScopedMiddlewareController:
        scoped_http_middlewares = use_http_middleware(scoped_http_middleware)
        # 多个 WS 中间件（洋葱顺序，后传入的在外层）与 Prefix 隔离一起验证
        multi_ws_middlewares = use_ws_middleware(
            counter_minus_one_websocket_middleware,
            counter_minus_two_websocket_middleware,
            only_message=True,
        )

        @Get('/local', response_model=BaseResp[str])
        def get_scoped_local(self):
            """Prefix 块内中间件接口"""
            return BaseResp(data='scoped ok')

        @WS('/websocket')
        async def ws_scoped(self, websocket: WebSocket):
            """Prefix 块内 WebSocket 中间件接口（多个 WS 中间件）"""
            await websocket.accept()
            await websocket.send_json({"msg": "scoped ws"})
            await websocket.close()

    # Prefix 块内不声明 HTTP 中间件：请求不经过 http_middlewares 记录
    @Prefix('/no-mw')
    class NoMwController:
        @Get('/item/{item_id}', response_model=BaseResp[str])
        def get_no_mw_item(self, item_id: str):
            """没有 HTTP 中间件的参数化接口"""
            return BaseResp(data=item_id)
