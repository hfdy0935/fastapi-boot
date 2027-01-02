from collections.abc import Callable, Sequence
from enum import Enum
from functools import reduce, wraps
from inspect import Parameter, iscoroutinefunction, signature
import inspect
from typing import Annotated, Any, TypeVar, cast

from fastapi import APIRouter, Response, params, WebSocket as FastAPIWebSocket
from fastapi.datastructures import Default, DefaultPlaceholder
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from fastapi.utils import generate_unique_id
from starlette.routing import BaseRoute
from starlette.types import ASGIApp, Lifespan

from .DI import create_injectable_instance

from .constants import APPTaskIDConstant, PropNameConstant
from .model import (
    BaseHttpRouteItem,
    BaseHttpRouteItemWithoutEndpoint,
    EndpointRouteRecord,
    LowerHttpMethod,
    PrefixRouteRecord,
    UseMiddlewareRecord,
    UseMiddlewareReturnValuePlaceholder,
    WebSocketRouteItem,
    WebSocketRouteItemWithoutEndpoint,
    SpecificHttpRouteItemWithoutEndpointAndMethods as SM,
)
from .stores import app_task_store, use_dep_record_store
from .context import usedep_context_manager
from .utils import (
    UseDepParamNameTransformer,
    extract_route_records,
    parse_class_var_to_inject,
)

T = TypeVar('T', bound=Callable)
RouterCls = TypeVar('RouterCls')

# ---------------------------------------------------- Controller ---------------------------------------------------- #


def get_use_result(cls: type[RouterCls]):
    """收集 Controller 类上的 use_dep 依赖与 use_*_middleware 中间件记录。

    :param cls: Controller 类
    :return: (依赖名到(类型注解, 依赖值)的字典, 中间件记录列表)
    """
    use_dep_dict: dict[str, tuple[type, params.Depends]] = {}
    cls_anno: dict = cls.__dict__.get('__annotations__', {})
    use_middleware_records: list[UseMiddlewareRecord] = []
    for k, v in vars(cls).items():
        if use_dep_record_store.has(v):
            dep_return_type = inspect.get_annotations(
                cast(params.Depends, v).dependency or (lambda: ...)
            ).get('return', Any)
            use_dep_dict[k] = (cls_anno.get(k) or dep_return_type, v)
        elif (
            isinstance(v, UseMiddlewareReturnValuePlaceholder)
            and (attr := getattr(v, PropNameConstant.USE_MIDDLEWARE))
            and isinstance(attr, UseMiddlewareRecord)
        ):
            use_middleware_records.append(attr)
    return use_dep_dict, use_middleware_records


def trans_endpoint(
    instance: Any,
    endpoint: Callable,
    use_dep_dict: dict,
    use_middleware_records: list[UseMiddlewareRecord],
):
    """包装 endpoint：注入 use_dep 依赖、替换 self，并给 WebSocket 挂中间件。

    :param instance: Controller 实例
    :param endpoint: 原始视图函数
    :param use_dep_dict: use_dep 依赖配置
    :param use_middleware_records: 中间件记录
    :return: 包装后的异步 endpoint
    """
    params: list[Parameter] = list(signature(endpoint).parameters.values())
    has_self = params[0].name == 'self' if params else False
    if has_self:
        params.pop(0)

    route_record = extract_route_records(endpoint)[0]
    # add use_dep's deps
    for k, v in use_dep_dict.items():
        annotation = Annotated[v[0], v[1]]
        if route_record.mcp_tool_flag == 'endpoint':
            from ..mcp_utils.utils import adapt_annotated_for_mcp

            annotation = adapt_annotated_for_mcp(annotation)
        params.append(
            Parameter(
                name=UseDepParamNameTransformer.encode(k),
                kind=Parameter.KEYWORD_ONLY,
                annotation=annotation,
            )
        )

    # replace endpoint
    @wraps(endpoint)
    async def new_endpoint(*args, **kwargs):
        # 请求上下文保存usedep依赖
        token = usedep_context_manager.set(
            {
                k: kwargs.pop(UseDepParamNameTransformer.encode(k))
                for k in use_dep_dict.keys()
            }
        )
        for v in kwargs.values():
            if isinstance(v, FastAPIWebSocket):
                for record in use_middleware_records:
                    record.add_ws_middleware(v)
        new_args = (instance, *args) if has_self else args
        try:
            if iscoroutinefunction(endpoint):
                return await endpoint(*new_args, **kwargs)
            return endpoint(*new_args, **kwargs)
        finally:
            usedep_context_manager.reset(token)

    setattr(
        new_endpoint,
        '__signature__',
        signature(new_endpoint).replace(parameters=params),
    )
    return new_endpoint


def resolve_endpoint(
    anchor: APIRouter,
    route_record: EndpointRouteRecord,
    instance: Any,
    use_deps_dict: dict,
    prefix: str,
    use_middleware_records: list[UseMiddlewareRecord],
    controller_prefix: str,
):
    """处理单个 endpoint：拼接挂载路径、记录 HTTP 中间件并挂载到目标路由器。

    :param anchor: 路由挂载的目标路由器（Controller 实例，自身带 prefix）
    :param route_record: endpoint 路由记录
    :param instance: Controller 实例
    :param use_deps_dict: use_dep 依赖配置
    :param prefix: 各层 @Prefix 累积的路径前缀，不含 Controller 自身前缀；
        与 endpoint 路径拼接后作为相对路径传给 mount_to，由 anchor 在挂载时补自身 prefix
    :param use_middleware_records: 中间件记录
    :param controller_prefix: Controller 路由器自身前缀；中间件按请求的完整外部路径
        匹配，需要用它与 prefix 拼出完整路径
    """
    path_in_controller = prefix + route_record.record.path
    path_with_controller = controller_prefix + path_in_controller
    if isinstance(route_record.record, BaseHttpRouteItem):
        urls_methods = [
            (path_with_controller, method.upper())
            for method in route_record.record.methods
        ]
        for r in use_middleware_records:
            r.http_urls_methods.extend(urls_methods)
    new_endpoint = trans_endpoint(
        instance, route_record.record.endpoint, use_deps_dict, use_middleware_records
    )
    route_record.record.replace_endpoint(new_endpoint).replace_path(
        path_in_controller
    ).mount_to(anchor)


def resolve_class_based_view(
    anchor: APIRouter,
    route_record: PrefixRouteRecord[RouterCls],
    prefix: str,
    controller_id: int,
    controller_prefix: str,
):
    """解析 Controller 类（含嵌套 @Prefix），挂载路由并记录 HTTP 中间件任务。

    :param anchor: 路由挂载的目标路由器（Controller 实例，自身带 prefix）
    :param route_record: Controller 或 Prefix 块的路由记录
    :param prefix: 上层各层 @Prefix 累积的路径前缀，不含 Controller 自身前缀
    :param controller_id: 控制器类 id，作为 app_task_store 的任务键
    :param controller_prefix: Controller 路由器自身前缀，透传给 resolve_endpoint
        用于中间件匹配完整外部路径
    :return: 类及嵌套 Prefix 中的 EndpointRouteRecord（已完成 self 替换与依赖注入包装）
    """
    cls: type[RouterCls] = route_record.cls
    use_deps_dict, use_middleware_records = get_use_result(cls)
    instance: RouterCls = create_injectable_instance(
        cls, parse_class_var_to_inject(cls)
    )
    new_prefix = prefix + route_record.prefix
    route_records: list[EndpointRouteRecord] = []

    for v in vars(cls).values():
        if hasattr(v, PropNameConstant.CONTROLLER_ROUTE_RECORD) and (
            attr := getattr(v, PropNameConstant.CONTROLLER_ROUTE_RECORD)
        ):
            if isinstance(attr, EndpointRouteRecord):
                attr.controller_prefix = controller_prefix
                resolve_endpoint(
                    anchor,
                    attr,
                    instance,
                    use_deps_dict,
                    new_prefix,
                    use_middleware_records,
                    controller_prefix,
                )
                route_records.append(attr)
            elif isinstance(attr, PrefixRouteRecord):
                sub_endpoint_records = resolve_class_based_view(
                    anchor, attr, new_prefix, controller_id, controller_prefix
                )
                route_records.extend(sub_endpoint_records)
    # add http middleware
    if use_middleware_records:
        app_task_store.add(
            controller_id,
            lambda param: reduce(
                lambda a, b: a + b, use_middleware_records
            ).add_http_middleware(param.app),
        )

    # endpoint中用self.xxx取usedep变量时的代理方法
    def getattribute_proxy(self: RouterCls, name: str, /):
        default = object.__getattribute__(self, name)
        if name in use_deps_dict.keys():
            store = usedep_context_manager.get()
            if store is not None:
                return store.get(name, default)
        return default

    if use_deps_dict:
        setattr(cls, '__getattribute__', getattribute_proxy)

    return route_records


class Controller(APIRouter):
    def __init__(
        self,
        prefix: str = '',
        *,
        tags: list[str | Enum] | None = None,
        dependencies: Sequence[params.Depends] | None = None,
        default_response_class: type[Response] = Default(JSONResponse),
        responses: dict[int | str, dict[str, Any]] | None = None,
        callbacks: list[BaseRoute] | None = None,
        routes: list[BaseRoute] | None = None,
        redirect_slashes: bool = True,
        default: ASGIApp | None = None,
        dependency_overrides_provider: Any | None = None,
        route_class: type[APIRoute] = APIRoute,
        on_startup: Sequence[Callable[[], Any]] | None = None,
        on_shutdown: Sequence[Callable[[], Any]] | None = None,
        lifespan: Lifespan[Any] | None = None,
        deprecated: bool | None = None,
        include_in_schema: bool = True,
        generate_unique_id_function: Callable[[APIRoute], str] = Default(
            generate_unique_id
        ),
        strict_content_type: bool | DefaultPlaceholder = Default(True),
        max_body_size: int | None = None,
        form_limits: Any = None,
    ):
        super().__init__(
            prefix=prefix,
            tags=tags,
            dependencies=dependencies,
            default_response_class=default_response_class,
            responses=responses,
            callbacks=callbacks,
            routes=routes,
            redirect_slashes=redirect_slashes,
            default=default,
            dependency_overrides_provider=dependency_overrides_provider,
            route_class=route_class,
            on_startup=on_startup,
            on_shutdown=on_shutdown,
            lifespan=lifespan,
            deprecated=deprecated,
            include_in_schema=include_in_schema,
            generate_unique_id_function=generate_unique_id_function,
            strict_content_type=cast(bool, strict_content_type),
            max_body_size=max_body_size,
            form_limits=form_limits,
        )

    def __call__(self, cls: type[RouterCls]) -> type[RouterCls]:
        controller_id = id(cls)
        route_records = resolve_class_based_view(
            self, PrefixRouteRecord(cls, ''), '', controller_id, self.prefix
        )
        app_task_store.add(controller_id, lambda param: param.app.include_router(self))
        setattr(cls, PropNameConstant.CONTROLLER_ROUTE_RECORD, route_records)
        if any(record.mcp_tool_flag == 'endpoint' for record in route_records):
            from ..mcp_utils.utils import bind_from_controller_records

            bind_from_controller_records(controller_id, route_records)
        if any(record.mcp_tool_flag == 'route' for record in route_records):
            from ..mcp_utils.utils import mount_global_http_mcp_tool_task

            app_task_store.add(
                APPTaskIDConstant.MOUNT_ROUTE_MCP,
                mount_global_http_mcp_tool_task,
                once=True,
            )
        return cls

    def __getattribute__(self, k: str):
        attr = super().__getattribute__(k)
        if k in [*LowerHttpMethod, 'api_route', 'websocket', 'websocket_route']:

            def decorator(*args, **kwds):
                def wrapper(endpoint):
                    # @Controller(...).websocket(...)  @Controller(...).websocket_route(...)
                    if k in ['websocket', 'websocket_route']:
                        r = EndpointRouteRecord(
                            record=WebSocketRouteItem(endpoint, *args, **kwds),
                            category='WebSocket',
                            controller_prefix=self.prefix,
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    elif k == 'api_route':
                        r = EndpointRouteRecord(
                            record=BaseHttpRouteItem(endpoint, *args, **kwds),
                            category='ClassControllerSingleEndpoint',
                            controller_prefix=self.prefix,
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    else:
                        r = EndpointRouteRecord(
                            record=BaseHttpRouteItem(
                                endpoint, methods=[k], *args, **kwds
                            ),
                            category='ClassControllerSingleEndpoint',
                            controller_prefix=self.prefix,
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    app_task_store.add(
                        id(endpoint), lambda param: param.app.include_router(self)
                    )
                    return endpoint

                return wrapper

            return decorator
        return attr


# ------------------------------------------------------Request Mapping ----------------------------------------------------- #


class Req(BaseHttpRouteItemWithoutEndpoint):
    def __call__(self, endpoint: T) -> T:
        is_top_level_endpoint = len(endpoint.__qualname__.split('.')) == 1
        route_record = EndpointRouteRecord(
            record=BaseHttpRouteItem(endpoint=endpoint, **self.dict).format_methods(),
            category=(
                'TopLevelEndpoint'
                if is_top_level_endpoint
                else 'ClassControllerNormalEndpoint'
            ),
        )
        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, route_record)
        if is_top_level_endpoint:
            app_task_store.add(
                id(endpoint), lambda param: route_record.record.mount_to(param.app)
            )

        return endpoint


class Get(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict)(endpoint)


class Post(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['POST'])(endpoint)


class Put(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['PUT'])(endpoint)


class Delete(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['DELETE'])(endpoint)


class Head(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['HEAD'])(endpoint)


class Patch(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['PATCH'])(endpoint)


class Trace(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['TRACE'])(endpoint)


class Options(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['OPTIONS'])(endpoint)


class WebSocket(WebSocketRouteItemWithoutEndpoint):
    def __call__(self, endpoint: T) -> T:
        is_top_level_endpoint = len(endpoint.__qualname__.split('.')) == 1
        route_record = EndpointRouteRecord(
            record=WebSocketRouteItem(endpoint=endpoint, **self.dict),
            category='WebSocket',
        )
        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, route_record)
        if is_top_level_endpoint:
            app_task_store.add(
                id(endpoint), lambda param: route_record.record.mount_to(param.app)
            )
        return endpoint


# ------------------------------------------------------ Prefix ------------------------------------------------------ #
C = TypeVar('C')


def Prefix(prefix: str = ""):
    """Controller中的隔离块
    >>> Example
    ```python
    def f1(p: str = Query()):
        return 'f1'
    def f2(q: int = Query()):
        return 'f2'

    @Controller()
    class UserController:
        p = use_dep(f1)

        @Prefix()
        class Foo:
            q = use_dep(f2)
            @Get()
            def get_user(self): # only need the query param 'q'
                return self.q
    ```
    """

    def wrapper(cls: type[C]) -> type[C]:
        prefix_route_record = PrefixRouteRecord(cls=cls, prefix=prefix)
        setattr(cls, PropNameConstant.CONTROLLER_ROUTE_RECORD, prefix_route_record)
        return cls

    return wrapper
