from fastapi_boot import provide_app
from .src.routing.cbv import EndpointController
from .src.routing.fbv import fbv_controllers
from .src.routing.websocket import WebSocketController
from .src.di.controller import DIController
from .src.common_dependency.controller import ItemController
from .src.middleware.controller import MiddlewareController
from .src.middleware.middleware import NativeMiddleware
from .src.subapp.controller import SubAppController
from .src.mcp.endpoint_mode import mcp_endpoint_controllers
from .src.mcp.route_mode import mcp_route_controllers
from .src.mcp.native import register_native_tools
from .src.tortoise.controller import UserController

app, mcp = provide_app(
    controllers=[
        EndpointController,
        *fbv_controllers,
        WebSocketController,
        DIController,
        ItemController,
        MiddlewareController,
        SubAppController,
        *mcp_endpoint_controllers,
        *mcp_route_controllers,
        UserController,
    ]
)
mcp = mcp or app.mcp()
register_native_tools(app, mcp)

# 原生 app.add_middleware：作用于整个 app（与 use_http_middleware 共存）
app.add_middleware(NativeMiddleware)
