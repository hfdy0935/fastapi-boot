from collections.abc import Callable
from types import EllipsisType
from typing import Any
from warnings import warn
import mcp_types
from fastmcp.apps.config import AppConfig
from fastmcp.utilities.authorization import AuthCheck
from fastmcp.utilities.tasks import TaskConfig

from ..core.constants import PropNameConstant
from ..core.model import EndpointRouteRecord
from ..core.stores import APPTaskParams, app_task_store
from .utils import _adapt_endpoint_for_mcp


class MCPTool:
    def __init__(
        self,
        name: str | None = None,
        version: str | int | None = None,
        title: str | None = None,
        description: str | None = None,
        icons: list[mcp_types.Icon] | None = None,
        tags: set[str] | None = None,
        output_schema: dict[str, Any] | EllipsisType | None = ...,
        annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
        meta: dict[str, Any] | None = None,
        app: AppConfig | dict[str, Any] | bool | None = None,
        task: bool | TaskConfig | None = None,
        timeout: float | None = None,
        auth: AuthCheck | list[AuthCheck] | None = None,
        run_in_thread: bool = True,
    ) -> None:
        self.params = {
            'name': name,
            'version': version,
            'title': title,
            'description': description,
            'icons': icons,
            'tags': tags,
            'output_schema': output_schema,
            'annotations': annotations,
            'meta': meta,
            'app': app,
            'task': task,
            'timeout': timeout,
            'auth': auth,
            'run_in_thread': run_in_thread,
        }

    def __call__(self, endpoint: Callable):
        if not hasattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD):
            warn(f'invalid MCP decorator usage in {endpoint}')
            return endpoint
        record = getattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD)
        if not isinstance(record, EndpointRouteRecord):
            warn(f'invalid MCP decorator usage in {endpoint}')
            return endpoint
        if record.category == 'WebSocket':
            warn(f'invalid MCP decorator usage in {endpoint}')
            return endpoint

        # Controller下的多个endpoint不处理，延迟到Controller call时再处理
        def handle_mcp_tool(param: APPTaskParams):
            param.mcp = param.mcp or param.app.mcp()
            param.mcp.tool(**self.params)(_adapt_endpoint_for_mcp(endpoint))

        if (
            record.category == 'ClassControllerSingleEndpoint'
            or record.category == 'TopLevelEndpoint'
        ):
            app_task_store.add(id(endpoint), handle_mcp_tool)

        record.is_mcp_tool = True
        record.mcp_tool_params.update(self.params)

        return endpoint
