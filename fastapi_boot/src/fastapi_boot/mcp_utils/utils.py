from collections import defaultdict
from collections.abc import Callable
from functools import wraps
from inspect import Parameter, iscoroutinefunction, signature
import json
from typing import Annotated, Any, cast
import typing
from fastapi import params
import httpx2
from fastmcp import FastMCP
from fastmcp.dependencies import Depends as MCPDepends
from fastmcp.utilities.openapi import HTTPRoute
from fastmcp.server.providers.openapi.components import (
    OpenAPIResource,
    OpenAPIResourceTemplate,
    OpenAPITool,
)
from fastmcp.utilities.tasks import TaskConfig
from fastmcp.apps.config import app_config_to_meta_dict
from mcp_types import ToolAnnotations


from ..core.stores import APPTaskParam, app_task_store
from ..core.model import BaseHttpRouteItem, EndpointRouteRecord
from ..core.utils import UseDepParamNameTransformer, extract_route_records

# --- 使用endpoint作为tool


def adapt_annotated_for_mcp(anno: Any):
    """为 FastAPI 依赖追加 MCP 依赖声明。"""
    args = typing.get_args(anno)
    fastapi_deps = [
        meta.dependency
        for meta in args[1:]
        if isinstance(meta, params.Depends) and meta.dependency is not None
    ]
    if not fastapi_deps:
        return anno
    return Annotated[*args, *[MCPDepends(dep) for dep in fastapi_deps]]


def _adapt_endpoint_for_mcp(endpoint: Callable):
    ori_signature = signature(endpoint)
    new_anno: dict[str, Any] = {}
    ori_params: list[Parameter] = list(signature(endpoint).parameters.values())
    new_params: list[Parameter] = []
    encode_param_raw_names: set[str] = set()
    for param in ori_params:
        name = UseDepParamNameTransformer.decode(param.name)
        new_anno_item = param.annotation
        new_param = param.replace(name=name, annotation=new_anno_item)
        new_params.append(new_param)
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

    setattr(new_endpoint, '__signature__', ori_signature.replace(parameters=new_params))
    setattr(new_endpoint, '__annotations__', new_anno)
    return new_endpoint


def bind_from_controller_records(
    controller_id: int, records: list[EndpointRouteRecord]
):
    def handle_mcp_tool(param: APPTaskParam, record: EndpointRouteRecord):
        param.mcp = param.mcp or param.app.mcp()
        param.mcp.tool(**record.mcp_tool_params)(
            _adapt_endpoint_for_mcp(record.record.endpoint)
        )

    for record in records:
        if record.mcp_tool_flag == 'endpoint':
            app_task_store.add(
                controller_id,
                (lambda record: lambda param: handle_mcp_tool(param, record))(record),
            )


# --- 使用route模式（OpenAPI/HTTP接口）作为tool


def _extract_openapi_schema(
    schema: dict, path_method_record_list: list[tuple[str, str, EndpointRouteRecord]]
) -> tuple[dict, dict[str, dict]]:
    paths: dict = schema.get('paths', {})
    components: dict = schema.get('components', {})
    tool_infos: dict[str, dict] = {}

    # 提取paths：OpenAPI 的 path 与路由记录里的完整路径应精确匹配，
    # 不能用 is_path_method_match 的模板匹配（同形不同参数名的路径会互相误配）
    res_paths = defaultdict(dict)
    for path in paths.keys():
        value: dict = paths.get(path, {})
        for method in value.keys():
            matched_records = [
                record
                for p1, m1, record in path_method_record_list
                if m1.upper() == method.upper() and p1 == path
            ]
            if matched_records and value.get(method):
                res_paths[path][method] = value[method]
                tool_infos[value[method]['operationId']] = matched_records[
                    0
                ].mcp_tool_params

    # 提取components
    components_schemas: dict = components.get('schemas', {})
    res_paths_str = json.dumps(res_paths, ensure_ascii=False)
    res_schemas = {k: v for k, v in components_schemas.items() if k in res_paths_str}

    return {
        **schema,
        'paths': res_paths,
        'components': {**components, 'schemas': res_schemas},
    }, tool_infos


def _build_route_mcp_server(
    param: APPTaskParam,
    new_openapi: dict,
    tool_infos: dict[str, dict],
) -> FastMCP:
    """根据裁剪后的 OpenAPI 构建 FastMCP server（同步可完成，无需事件循环）。"""

    client = httpx2.AsyncClient(
        transport=httpx2.ASGITransport(app=param.app),
        base_url='',
    )

    # 从openapi筛选MCPTool.route装饰的record，生成FastMCP
    def mcp_component_fn(
        _: HTTPRoute,
        tool: OpenAPITool | OpenAPIResource | OpenAPIResourceTemplate,
    ):
        if tool.name not in tool_infos:
            return
        tool = cast(OpenAPITool, tool)
        params = tool_infos[tool.name]

        tool.name = params.get('name') or tool.name
        for key in ('title', 'description', 'icons', 'tags', 'auth'):
            value = params.get(key)
            if value is not None:
                setattr(tool, key, value)

        # output_schema 默认值是 Ellipsis（=未传），None 则是显式关闭，
        # 需要区分，所以这里保留 Ellipsis 判断。
        output_schema = params.get('output_schema')
        if output_schema is not Ellipsis:
            tool.output_schema = output_schema

        version = params.get('version')
        if version is not None:
            tool.version = str(version)

        annotations = params.get('annotations')
        if annotations is not None:
            tool.annotations = (
                annotations
                if isinstance(annotations, ToolAnnotations)
                else ToolAnnotations(**annotations)
            )

        meta = params.get('meta')
        if meta is not None:
            tool.meta = meta
        app = params.get('app')
        if app is not None and app is not False:
            meta = dict(tool.meta) if tool.meta else {}
            if app is True:
                meta['ui'] = True
            else:
                meta['ui'] = app_config_to_meta_dict(app)
            tool.meta = meta

        task = params.get('task')
        if task is not None:
            tool.task_config = (
                task if isinstance(task, TaskConfig) else TaskConfig.from_bool(task)
            )

    return FastMCP.from_openapi(
        openapi_spec=new_openapi,
        client=client,
        mask_error_details=True,
        mcp_component_fn=mcp_component_fn,
    )


def mount_global_http_mcp_tool_task(param: APPTaskParam):
    """把 route 模式的 MCP 工具挂载到 app.mcp（控制器须列入 controllers）。"""
    path_method_record_list: list[tuple[str, str, EndpointRouteRecord]] = []
    for ctrl in param.controllers or []:
        for record in extract_route_records(ctrl):
            if record.mcp_tool_flag == 'route' and isinstance(
                record.record, BaseHttpRouteItem
            ):
                for method in record.record.methods:
                    path_method_record_list.append(
                        (record.controller_prefix + record.record.path, method, record)
                    )

    if not path_method_record_list:
        return

    # # tool_info: {tool_name: tool_params}
    new_openapi, tool_infos = _extract_openapi_schema(
        param.app.openapi(), path_method_record_list
    )

    mcp = _build_route_mcp_server(param, new_openapi, tool_infos)
    param.mcp = param.mcp or param.app.mcp()
    param.mcp.mount(mcp)
