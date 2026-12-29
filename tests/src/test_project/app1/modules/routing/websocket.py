from fastapi import WebSocket
from fastapi_boot.core import Controller, WS


@Controller('/websocket')
class WebSocketController:
    @WS()
    async def ws_hello(self, websocket: WebSocket):
        """WebSocket 问候接口"""
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()
