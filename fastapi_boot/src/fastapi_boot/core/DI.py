from collections.abc import Callable
from inspect import Parameter, _empty, signature, isclass
import inspect
from typing import Annotated, Any, TypeVar, get_args, get_origin, overload
from .exceptions import InjectFailException
from .stores import dep_store
from .utils import parse_class_var_to_inject

T = TypeVar('T')


def inject_params_deps(params: list[Parameter]):
    """

    Args:
        params (list[Parameter]): params

    Raises:
        InjectFailException: 参数缺少类型注解，或对应依赖未注册时抛出

    Returns:
        tuple[list, dict]: 位置参数列表与关键字参数字典
    """
    position_params = []
    keyword_params = {}

    def add_param(param: Parameter, value: Any):
        if param.kind == inspect.Parameter.POSITIONAL_ONLY:
            position_params.append(value)
        else:
            keyword_params[param.name] = value

    for param in params:
        # 1. 有默认值
        if param.default != _empty:
            add_param(param, param.default)
        else:
            # 2. 无默认值
            # 2.1 没有类型注解
            if param.annotation == _empty:
                raise InjectFailException(f'缺少参数 "{param.name}" 的类型或默认值.')
            # 2.2. 有默认值
            # 2.2.1. 默认值是Annotated，根据type + name 注入依赖
            if get_origin(param.annotation) == Annotated:
                tp, name, *_ = get_args(param.annotation)
                add_param(param, dep_store.inject_dep(tp, name))
            else:
                # 2.2.2 其他类型，只根据type注入依赖
                add_param(param, dep_store.inject_dep(param.annotation, None))
    return position_params, keyword_params


def create_injectable_instance(cls: type[T], extra: dict | None = None) -> T:
    old_params = list(signature(cls.__init__).parameters.values())[1:]  # omit self
    new_params = [
        i
        for i in old_params
        if i.kind not in (Parameter.VAR_KEYWORD, Parameter.VAR_POSITIONAL)
    ]  # omit *args、**kwargs
    calling_params = inject_params_deps(new_params)
    if hasattr(cls.__init__, '__globals__'):
        cls.__init__.__globals__.update({cls.__name__: cls})
    ins: T = cls(*calling_params[0], **calling_params[1])
    extra = extra or {}
    extra_params = inject_params_deps(
        [
            Parameter(name=name, kind=Parameter.POSITIONAL_ONLY, annotation=tp)
            for name, tp in extra.items()
        ]
    )
    for name, value in zip(extra.keys(), [*extra_params[0], *extra_params[1].values()]):
        setattr(ins, name, value)
    return ins


@overload
def Injectable(class_or_name: str, /) -> Callable[[type[T]], type[T]]: ...


@overload
def Injectable(class_or_name: type[T], /) -> type[T]: ...


def Injectable(class_or_name: str | type[T], /):
    """
    # Example
    ```python
    @Injectable
    class Foo:...

    @Injectable('bar1')
    class Bar:...
    ```

    """
    if isclass(class_or_name):
        dep_store.add_dep(
            class_or_name,
            None,
            create_injectable_instance(
                class_or_name, parse_class_var_to_inject(class_or_name)
            ),
        )
        return class_or_name
    else:

        def wrapper(cls: type[T], /):
            dep_store.add_dep(
                cls,
                class_or_name,
                create_injectable_instance(cls, parse_class_var_to_inject(cls)),
            )
            return cls

        return wrapper


def create_bean_instance(func: Callable[[Any], T]) -> T:
    params = list(signature(func).parameters.values())
    params = [
        i
        for i in params
        if i.kind not in (Parameter.VAR_KEYWORD, Parameter.VAR_POSITIONAL)
    ]  # omit *args、**kwargs
    calling_params = inject_params_deps(params)
    instance = func(*calling_params[0], **calling_params[1])
    return instance


@overload
def Bean(func_or_name: str, /) -> Callable[[Callable[..., T]], T]: ...


@overload
def Bean(func_or_name: Callable[..., T], /) -> Callable[..., T]: ...


def Bean(func_or_name: str | Callable[..., T], /):
    """
    # Example
    ```python
    @Bean
    def foo() -> User:
        return User(name='foo', age=18)

    @Bean('bar')
    def bar() -> User:
        return User(name='bar', age=19)
    ```

    """
    if callable(func_or_name):
        tp = func_or_name.__annotations__.get('return', None)
        assert (
            tp
        ), f'The function "{func_or_name.__name__}" decorated by Bean decorator must have a return type annotation.'
        dep_store.add_dep(tp, None, create_bean_instance(func_or_name))
        return func_or_name
    else:

        def wrapper(func: Callable[[Any], T], /):
            tp = func.__annotations__.get('return', None)
            assert (
                tp
            ), f'The function "{func.__name__}" decorated by Bean decorator must have a return type annotation.'
            dep_store.add_dep(tp, func_or_name, create_bean_instance(func))
            return func

        return wrapper
