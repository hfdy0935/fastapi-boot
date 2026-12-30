from typing import Any, TypeVar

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
