from fastapi_boot.core import provide_app
from .modules.routing.cbv import EndpointController
from .modules.routing.fbv import fbv_controllers
from .modules.routing.websocket import WebSocketController
from .modules.di.controller import DIController
from .modules.common_dependency.controller import ItemController
from .modules.middleware.controller import MiddlewareController
from .modules.subapp.controller import SubAppController
from .modules.mcp.controller import MCPController
from .modules.mcp.fbv import mcp_fbv_controllers
from .modules.tortoise.controller import UserController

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
