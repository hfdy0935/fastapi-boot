from fastapi_boot.core import provide_app
from .src.routing.cbv import EndpointController
from .src.routing.fbv import fbv_controllers
from .src.routing.websocket import WebSocketController
from .src.di.controller import DIController
from .src.common_dependency.controller import ItemController
from .src.middleware.controller import MiddlewareController
from .src.subapp.controller import SubAppController
from .src.mcp.controller import MCPController
from .src.mcp.fbv import mcp_fbv_controllers
from .src.tortoise.controller import UserController

# 注册顺序与文档教程章节顺序保持一致：
# 路由与视图 → 依赖注入 → 公共依赖 → 中间件 → 子应用 → MCP → Tortoise
app = provide_app(
    controllers=[
        EndpointController,
        *fbv_controllers,
        WebSocketController,
        DIController,
        ItemController,
        MiddlewareController,
        SubAppController,
        MCPController,
        *mcp_fbv_controllers,
        UserController,
    ]
)
