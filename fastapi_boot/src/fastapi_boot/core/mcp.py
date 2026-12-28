from collections.abc import Callable
from functools import wraps
from inspect import Parameter, iscoroutinefunction, signature
from types import EllipsisType
from typing import Annotated, Any, TypeVar
import typing
from warnings import warn
from fastmcp.dependencies import Depends as MCPDepends
from fastapi import params
import mcp_types
from fastmcp.apps.config import AppConfig
from fastmcp.utilities.tasks import TaskConfig
from fastmcp.utilities.authorization import AuthCheck

from .utils import UseDepParamNameTransformer

from .const import (
    APPTaskParams,
    PropNameConstant,
    app_task_store,
)
from .model import EndpointRouteRecord

T = TypeVar('T')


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
            return
        record = getattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD)
        if not isinstance(record, EndpointRouteRecord):
            warn(f'invalid MCP decorator usage in {endpoint}')
            return
        if record.category == 'WebSocket':
            warn(f'invalid MCP decorator usage in {endpoint}')
            return endpoint

        # Controller下的多个endpoint不处理，延迟到Controller call时再处理
        def handle_mcp_tool(param: APPTaskParams):
            param.mcp = param.mcp or param.app.mcp()
            param.mcp.tool(**self.params)(MCPTool._adapt_endpoint_for_mcp(endpoint))

        if (
            record.category == 'ClassControllerSingleEndpoint'
            or record.category == 'TopLevelEndpoint'
        ):
            app_task_store.add(id(endpoint), handle_mcp_tool)

        record.is_mcp_tool = True
        record.mcp_tool_params.update(self.params)

        return endpoint

    @classmethod
    def _adapt_annotated_for_mcp(cls, anno: Annotated):
        args = typing.get_args(anno)
        fastapi_deps = [
            meta.dependency
            for meta in args[1:]
            if isinstance(meta, params.Depends)
            and meta.dependency is not None
            and not signature(meta.dependency).parameters
        ]
        return Annotated[*args, *[MCPDepends(dep) for dep in fastapi_deps]]

    @classmethod
    def _adapt_endpoint_for_mcp(cls, endpoint: Callable):
        ori_signature = signature(endpoint)
        new_anno: dict[str, Any] = {}
        ori_params: list[Parameter] = list(signature(endpoint).parameters.values())
        new_params: list[Parameter] = []
        encode_param_raw_names: set[str] = set()
        for param in ori_params:
            name = UseDepParamNameTransformer.decode(param.name)
            new_anno_item = (
                MCPTool._adapt_annotated_for_mcp(param.annotation)
                if typing.get_origin(param.annotation) == Annotated
                else param.annotation
            )
            new_params.append(param.replace(name=name, annotation=new_anno_item))
            new_anno[name] = new_anno_item
            if name != param.name:
                encode_param_raw_names.add(name)

        @wraps(endpoint)
        async def new_endpoint(*args, **kwargs):
            new_kwargs = {
                (
                    UseDepParamNameTransformer.encode(k)
                    if k in encode_param_raw_names
                    else k
                ): v
                for k, v in kwargs.items()
            }
            if iscoroutinefunction(endpoint):
                return await endpoint(*args, **new_kwargs)
            return endpoint(*args, **new_kwargs)

        setattr(
            new_endpoint, '__signature__', ori_signature.replace(parameters=new_params)
        )
        setattr(new_endpoint, '__annotations__', new_anno)
        return new_endpoint

    @classmethod
    def bind_from_controller_records(
        cls, controller_id: int, records: list[EndpointRouteRecord]
    ):
        def handle_mcp_tool(param: APPTaskParams, record: EndpointRouteRecord):
            param.mcp = param.mcp or param.app.mcp()
            param.mcp.tool(**record.mcp_tool_params)(
                cls._adapt_endpoint_for_mcp(record.record.endpoint)
            )

        for record in records:
            if not record.is_mcp_tool:
                continue
            app_task_store.add(
                controller_id,
                (lambda record: lambda param: handle_mcp_tool(param, record))(record),
            )
