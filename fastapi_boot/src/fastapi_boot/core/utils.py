from typing import Any, TypeVar

from .model import EndpointRouteRecord

from .constants import PropNameConstant

T = TypeVar('T')


def parse_class_var_to_inject(cls: type[T]) -> dict[str, tuple[type, Any]]:
    """解析ClassVar，提取需要注入的依赖
    格式： name: type，不能有默认值
    """
    dict_vars = vars(cls)
    annotations_vars: dict = dict_vars.get('__annotations__', {})
    return {
        name: anno for name, anno in annotations_vars.items() if name not in dict_vars
    }


class UseDepParamNameTransformer:
    @classmethod
    def encode(cls, name: str):
        return f'{PropNameConstant.USE_DEP_PARAM_PREFIX_IN_ENDPOINT}_{name}'

    @classmethod
    def decode(cls, name: str):
        return name.removeprefix(
            f'{PropNameConstant.USE_DEP_PARAM_PREFIX_IN_ENDPOINT}_'
        )


def extract_route_records(controller_or_endpoint: Any) -> list[EndpointRouteRecord]:
    """
    从Controller或Endpoint中提取路由记录
    """
    if not hasattr(controller_or_endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD):
        return []
    attr = getattr(controller_or_endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD)
    res: list[EndpointRouteRecord] = []

    def _handle_record(record: Any):
        if isinstance(record, EndpointRouteRecord):
            res.append(record)

    if isinstance(attr, list):
        for el in attr:
            _handle_record(el)
    else:
        _handle_record(attr)
    return res
