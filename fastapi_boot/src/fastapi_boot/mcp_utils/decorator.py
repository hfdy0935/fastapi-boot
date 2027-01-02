from collections.abc import Callable
from types import EllipsisType
from typing import Any
from warnings import warn
import mcp_types
from fastmcp.apps.config import AppConfig
from fastmcp.utilities.authorization import AuthCheck
from fastmcp.utilities.tasks import TaskConfig

from ..core.constants import PropNameConstant, APPTaskIDConstant
from ..core.model import EndpointRouteRecord
from ..core.stores import APPTaskParam, app_task_store
from .utils import _adapt_endpoint_for_mcp, mount_global_http_mcp_tool_task


def _get_valid_record(endpoint: Callable) -> EndpointRouteRecord | None:
    record = getattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, None)
    if isinstance(record, EndpointRouteRecord) and record.category != 'WebSocket':
        return record
    warn(f'invalid MCP decorator usage in {endpoint}')
    return None


class MCPTool:
    @classmethod
    def endpoint(
        cls,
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
    ) -> Callable[[Callable], Callable]:
        """endpoint 模式：把处理函数直接注册为 MCP 工具（工具名默认取函数名）。"""

        mcp_tool_params = {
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

        def decorator(endpoint: Callable):
            record = _get_valid_record(endpoint)
            if record is None:
                return endpoint

            def handle_mcp_tool(param: APPTaskParam):
                param.mcp = param.mcp or param.app.mcp()
                param.mcp.tool(**mcp_tool_params)(_adapt_endpoint_for_mcp(endpoint))

            if (
                record.category == 'ClassControllerSingleEndpoint'
                or record.category == 'TopLevelEndpoint'
            ):
                app_task_store.add(id(endpoint), handle_mcp_tool)

            record.mcp_tool_flag = 'endpoint'
            record.mcp_tool_params.update(mcp_tool_params)

            return endpoint

        return decorator

    @classmethod
    def route(
        cls,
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
        auth: AuthCheck | list[AuthCheck] | None = None,
    ) -> Callable[[Callable], Callable]:
        """route 模式：根据 HTTP 路由的 OpenAPI 生成 MCP 工具。"""

        mcp_tool_params = {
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
            'auth': auth,
        }

        def decorator(endpoint: Callable):
            record = _get_valid_record(endpoint)
            if record is None:
                return endpoint

            if (
                record.category == 'ClassControllerSingleEndpoint'
                or record.category == 'TopLevelEndpoint'
            ):
                app_task_store.add(
                    APPTaskIDConstant.MOUNT_ROUTE_MCP,
                    mount_global_http_mcp_tool_task,
                    once=True,
                )
            record.mcp_tool_flag = 'route'
            record.mcp_tool_params.update(mcp_tool_params)

            return endpoint

        return decorator
