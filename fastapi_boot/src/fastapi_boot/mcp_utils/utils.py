from collections.abc import Callable
from functools import wraps
from inspect import Parameter, iscoroutinefunction, signature
from typing import Annotated, Any
import typing
from fastapi import params

from ..core.stores import APPTaskParams, app_task_store
from ..core.model import EndpointRouteRecord
from ..core.utils import UseDepParamNameTransformer


def _adapt_annotated_for_mcp(anno: Annotated):
    from fastmcp.dependencies import Depends as MCPDepends

    args = typing.get_args(anno)
    fastapi_deps = [
        meta.dependency
        for meta in args[1:]
        if isinstance(meta, params.Depends)
        and meta.dependency is not None
        and not signature(meta.dependency).parameters
    ]
    return Annotated[*args, *[MCPDepends(dep) for dep in fastapi_deps]]


def _adapt_endpoint_for_mcp(endpoint: Callable):
    ori_signature = signature(endpoint)
    new_anno: dict[str, Any] = {}
    ori_params: list[Parameter] = list(signature(endpoint).parameters.values())
    new_params: list[Parameter] = []
    encode_param_raw_names: set[str] = set()
    for param in ori_params:
        name = UseDepParamNameTransformer.decode(param.name)
        new_anno_item = (
            _adapt_annotated_for_mcp(param.annotation)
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


def bind_from_controller_records(
    controller_id: int, records: list[EndpointRouteRecord]
):
    def handle_mcp_tool(param: APPTaskParams, record: EndpointRouteRecord):
        param.mcp = param.mcp or param.app.mcp()
        param.mcp.tool(**record.mcp_tool_params)(
            _adapt_endpoint_for_mcp(record.record.endpoint)
        )

    for record in records:
        if not record.is_mcp_tool:
            continue
        app_task_store.add(
            controller_id,
            (lambda record: lambda param: handle_mcp_tool(param, record))(record),
        )
