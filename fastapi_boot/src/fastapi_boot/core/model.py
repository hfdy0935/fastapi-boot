from collections.abc import Callable, Coroutine, Sequence
from dataclasses import dataclass, field, fields
from enum import Enum
from functools import wraps
from http import HTTPMethod
from typing import Any, Generic, Literal, Self, TypeVar

from fastapi import APIRouter, FastAPI, Response, Request, WebSocket
from fastapi.datastructures import Default, DefaultPlaceholder
from fastapi.params import Depends
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from fastapi.types import IncEx
from fastapi.utils import generate_unique_id
from starlette.routing import BaseRoute, compile_path

T = TypeVar('T')
HttpStrMethod = Literal[
    'GET',
    'POST',
    'PUT',
    'DELETE',
    'CONNECT',
    'HEAD',
    'OPTIONS',
    'TRACE',
    'PATCH',
]
LowerHttpMethod = [m.value.lower() for m in list(HTTPMethod)]
MCPToolFlag = Literal['endpoint', 'route', None]

# -------------------------------------------------- request params -------------------------------------------------- #


@dataclass
class SpecificHttpRouteItemWithoutEndpointAndMethods:
    """specific http params without endpoint and methods"""

    path: str = ''
    response_model: Any = None
    status_code: int | None = None
    tags: list[str | Enum] | None = field(default_factory=list)
    dependencies: Sequence[Any] | None = None
    summary: str | None = None
    description: str | None = None
    response_description: str = 'Successful Response'
    responses: dict[int | str, dict[str, Any]] | None = None
    deprecated: bool | None = None
    operation_id: str | None = None
    response_model_include: IncEx | None = None
    response_model_exclude: IncEx | None = None
    response_model_by_alias: bool = True
    response_model_exclude_unset: bool = False
    response_model_exclude_defaults: bool = False
    response_model_exclude_none: bool = False
    include_in_schema: bool = True
    response_class: type[Response] | Any = field(
        default_factory=lambda: Default(JSONResponse)
    )
    name: str | None = None
    callbacks: list[BaseRoute] | None = None
    openapi_extra: dict[str, Any] | None = None
    generate_unique_id_function: Any = field(
        default_factory=lambda: Default(generate_unique_id)
    )
    strict_content_type: bool | DefaultPlaceholder = field(
        default_factory=lambda: Default(True)
    )
    max_body_size: int | None = None
    form_limits: Any = None

    @property
    def dict(self: 'SpecificHttpRouteItemWithoutEndpointAndMethods'):
        return {f.name: getattr(self, f.name) for f in fields(self)}


@dataclass
class BaseHttpRouteItemWithoutEndpoint(SpecificHttpRouteItemWithoutEndpointAndMethods):
    """Req params without endpoint"""

    methods: set[HTTPMethod | HttpStrMethod] | list[HTTPMethod | HttpStrMethod] = field(
        default_factory=lambda: ['GET']
    )


@dataclass
class BaseHttpRouteItem:
    """req params"""

    endpoint: Callable
    path: str = ''
    response_model: Any = None
    status_code: int | None = None
    tags: list[str | Enum] | None = field(default_factory=list)
    dependencies: Sequence[Any] | None = None
    summary: str | None = None
    description: str | None = None
    response_description: str = 'Successful Response'
    responses: dict[int | str, dict[str, Any]] | None = None
    deprecated: bool | None = None
    methods: set[str] | list[str] = field(default_factory=lambda: ['GET'])
    operation_id: str | None = None
    response_model_include: IncEx | None = None
    response_model_exclude: IncEx | None = None
    response_model_by_alias: bool = True
    response_model_exclude_unset: bool = False
    response_model_exclude_defaults: bool = False
    response_model_exclude_none: bool = False
    include_in_schema: bool = True
    response_class: type[Response] | Any = field(
        default_factory=lambda: Default(JSONResponse)
    )
    name: str | None = None
    route_class_override: type[APIRoute] | None = None
    callbacks: list[BaseRoute] | None = None
    openapi_extra: dict[str, Any] | None = None
    generate_unique_id_function: Callable[[APIRoute], str] = field(
        default_factory=lambda: Default(generate_unique_id)
    )
    strict_content_type: bool | DefaultPlaceholder = field(
        default_factory=lambda: Default(True)
    )
    max_body_size: int | None = None
    form_limits: Any = None

    def format_methods(self):
        self.methods = [
            m.value if isinstance(m, HTTPMethod) else m.upper() for m in self.methods
        ]
        return self

    def replace_endpoint(self, endpoint: Callable):
        self.endpoint = endpoint
        return self

    def replace_path(self, path: str):
        self.path = path
        return self

    def mount_to(self, anchor: APIRouter | FastAPI):
        target = anchor.router if isinstance(anchor, FastAPI) else anchor
        params_dict = {f.name: getattr(self, f.name) for f in fields(self)}
        for method in self.methods:
            target.add_api_route(**{**params_dict, 'methods': [method]})


@dataclass
class WebSocketRouteItemWithoutEndpoint:
    """websocket params without endpoint"""

    path: str = ""
    name: str | None = None
    dependencies: Sequence[Depends] | None = None

    @property
    def dict(self):
        return {f.name: getattr(self, f.name) for f in fields(self)}


@dataclass
class WebSocketRouteItem:

    endpoint: Callable
    path: str
    name: str | None = None
    dependencies: Sequence[Depends] | None = None

    def replace_endpoint(self, endpoint: Callable):
        self.endpoint = endpoint
        return self

    def replace_path(self, path: str):
        self.path = path
        return self

    def mount_to(self, anchor: APIRouter | FastAPI):
        params_dict = {f.name: getattr(self, f.name) for f in fields(self)}
        anchor.add_api_websocket_route(**params_dict)


# --------------------------------------------------- route record -------------------------------------------------- #
@dataclass
class EndpointRouteRecord:
    record: BaseHttpRouteItem | WebSocketRouteItem
    controller_prefix: str = ''
    category: Literal[
        'ClassControllerNormalEndpoint',
        'TopLevelEndpoint',
        'ClassControllerSingleEndpoint',
        'WebSocket',
    ] = 'ClassControllerNormalEndpoint'
    mcp_tool_flag: MCPToolFlag = None
    mcp_tool_params: dict = field(default_factory=dict)


@dataclass
class PrefixRouteRecord(Generic[T]):
    """prefix

    Args:
        cls (type): class decorated by Prefix
        prefix (str): prefix path
    """

    cls: type[T]
    prefix: str = ""


# ---------------------------------------------------- record ---------------------------------------------------- #


def is_path_method_match(item1: dict, item2: dict):
    """判断两个路由记录的 path 和 method 是否匹配，支持路径参数模板。"""
    path1 = item1.get('path')
    path2 = item2.get('path')
    method1: str = item1.get('method', '').upper()
    method2: str = item2.get('method', '').upper()
    if method1 != method2:
        return False
    if path1 == path2:
        return True

    for template, actual in ((path1, path2), (path2, path1)):
        if template and actual and '{' in template:
            try:
                path_regex, _, _ = compile_path(template)
            except ValueError:
                continue
            match = path_regex.match(actual)
            if match and match.end() == len(actual):
                return True
    return False


@dataclass
class UseMiddlewareRecord:
    """use_middleware record in controller"""

    # url+请求方法，用来定位要拦截的请求
    http_urls_methods: list[tuple[str, str]] = field(default_factory=list)
    http_dispatches: list[
        Callable[[Request, Callable[[Request], Coroutine[Any, Any, Response]]], Any]
    ] = field(default_factory=list)
    ws_dispatches: list[
        Callable[[WebSocket, Callable[[WebSocket], Coroutine[Any, Any, None]]], None]
    ] = field(default_factory=list)
    ws_only_message: bool = False

    def add_http_middleware(self, app: FastAPI):
        """add midleware to app"""

        async def wrapper(
            request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Any]]
        ):
            # exclude root_path
            scope_path = request.scope.get('path', '').replace(
                request.scope.get('root_path', ''), ''
            )
            if any(
                is_path_method_match(
                    {'path': scope_path, 'method': request.method},
                    {'path': p1, 'method': m1},
                )
                for p1, m1 in self.http_urls_methods
            ):
                for func in self.http_dispatches:
                    # "call_next" default param ==> save call_next of each loop to avoid "maximum recursion depth exceeded".
                    # "func" default params ==> save "func" of each loop to avoid repeatation of last func.

                    async def temp1(request, call_next=call_next, func=func):
                        async def temp2(request):
                            return await call_next(request)

                        return await func(request, temp2)

                    call_next = temp1
            # if no matched middleware, just call original call_next, else call the accural call_next.
            return await call_next(request)

        app.middleware('http')(wrapper)

    def add_ws_middleware(self, websocket: WebSocket):
        if not self.ws_dispatches:
            return

        def wrapper1(target: Callable):
            """target: method need to be replace"""

            async def wrapper2(*args, **kwargs):
                nonlocal target
                call_next = target
                for func in self.ws_dispatches:
                    # partial param websocket as placeholder

                    async def temp1(
                        websocket=websocket, call_next=call_next, func=func
                    ):
                        async def temp2(websocket=websocket):
                            return await call_next(*args, **kwargs)

                        not_message = (args[0] or {}).get(
                            'type', ''
                        ) != 'websocket.send'
                        return (
                            await temp2()
                            if (not_message and self.ws_only_message)
                            else await func(websocket, temp2)
                        )

                    call_next = temp1  # type: ignore
                return await call_next()

            return wrapper2

        websocket.send = wraps(websocket.send)(wrapper1(websocket.send))

    def __add__(self, other: Self) -> Self:
        """merge other http_dispatches"""
        self.http_dispatches.extend(other.http_dispatches)
        return self


class UseMiddlewareReturnValuePlaceholder: ...
