from fastapi import WebSocket
from fastapi import WebSocketDisconnect
from fastapi_boot import Controller, WS


class ChatConnectionManager:
    """在线连接管理器：记录每个用户的 WebSocket，支持单发和群发。"""

    def __init__(self):
        self.connections: dict[str, WebSocket] = {}

    def connect(self, user_id: str, websocket: WebSocket):
        self.connections[user_id] = websocket
        print(f'{user_id} 加入了聊天，当前在线: {len(self.connections)} 人')

    def disconnect(self, user_id: str):
        self.connections.pop(user_id, None)

    async def send_to(self, user_id: str, message: str) -> bool:
        """给指定用户发送消息（点对点）。"""
        websocket = self.connections.get(user_id)
        if websocket is None:
            return False
        await websocket.send_json({"type": "to", "target": user_id, "message": message})
        return True

    async def broadcast(self, message: str, sender: str | None = None):
        """群发消息给所有在线用户。"""
        for user_id, websocket in list(self.connections.items()):
            if user_id == sender:
                continue
            try:
                await websocket.send_json({"type": "broadcast", "from": sender, "message": message})
            except WebSocketDisconnect:
                self.disconnect(user_id)


chat_manager = ChatConnectionManager()


@Controller('/websocket')
class WebSocketController:
    @WS()
    async def ws_hello(self, websocket: WebSocket):
        """WebSocket 问候接口"""
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()

    @WS('/chat/{user_id}')
    async def ws_chat(self, websocket: WebSocket, user_id: str):
        """多人聊天：连接后接收指令，to 发给指定用户，all 群发。

        客户端发送 JSON：
          {"type": "to", "target": "alice", "message": "hi"}
          {"type": "all", "message": "hello everyone"}
        """
        await websocket.accept()
        chat_manager.connect(user_id, websocket)
        try:
            while True:
                data = await websocket.receive_json()
                if data.get("type") == "to":
                    await chat_manager.send_to(data.get("target", ""), data.get("message", ""))
                elif data.get("type") == "all":
                    await chat_manager.broadcast(data.get("message", ""), sender=user_id)
        except WebSocketDisconnect:
            chat_manager.disconnect(user_id)
