from fastapi.testclient import TestClient
import pytest

from fastapi_boot import (
    Bean,
    Controller,
    Get,
    Injectable,
    Prefix,
    provide_app,
    inject,
)
from fastapi_boot.core.exceptions import InjectFailException


def test_injectable_constructor_class_var_and_positional_only():
    """@Injectable 的构造函数注入：类属性、命名和仅位置参数都能解析。"""
    class Config:
        def __init__(self) -> None:
            self.value = 'configured'

    @Injectable
    class ConfigBean:
        def __init__(self) -> None:
            self.value = 42

    @Injectable('service')
    class Service:
        config: ConfigBean

        def __init__(self, config: ConfigBean) -> None:
            self.config = config

    @Injectable
    class PositionalOnlyService:
        def __init__(self, config: ConfigBean, flag: int = 7, /) -> None:
            self.config = config
            self.flag = flag

    assert inject(ConfigBean).value == 42
    service = inject(Service, 'service')
    assert service.config.value == 42
    assert service.config is inject(ConfigBean)

    positional = inject(PositionalOnlyService)
    assert positional.config is inject(ConfigBean)
    assert positional.flag == 7


def test_missing_dependency_raises():
    """依赖未注册时注入抛 InjectFailException，而不是静默失败。"""
    class Missing:
        pass

    with pytest.raises(InjectFailException, match='依赖未找到'):

        @Injectable
        class NeedsMissing:
            def __init__(self, missing: Missing) -> None:
                self.missing = missing

    with pytest.raises(InjectFailException, match='依赖未找到'):
        inject(Missing)
    with pytest.raises(InjectFailException, match='依赖未找到'):
        inject(Missing, 'named')


def test_injectable_missing_parameter_annotation_raises():
    """注入参数既没有类型注解也没有默认值时，明确报错。"""
    with pytest.raises(InjectFailException, match='缺少参数'):

        @Injectable
        class MissingAnnotation:
            def __init__(self, value) -> None:
                self.value = value


def test_injectable_duplicate_type_and_name_overwrite_with_warning():
    """重复注册同类型/同名依赖时告警，并以最新注册的实例覆盖。"""
    class Duplicated:
        pass

    Injectable(Duplicated)
    first = inject(Duplicated)
    assert isinstance(first, Duplicated)

    with pytest.warns(UserWarning, match='依赖已存在'):
        Injectable(Duplicated)
    second = inject(Duplicated)
    assert second is not first
    assert isinstance(second, Duplicated)

    @Injectable('named')
    class Named:
        pass

    first_named = inject(Named, 'named')
    with pytest.warns(UserWarning, match='依赖已存在'):
        Injectable('named')(Named)
    second_named = inject(Named, 'named')
    assert second_named is not first_named
    assert isinstance(second_named, Named)


def test_bean_by_type_and_name():
    """@Bean 可按类型匿名注册，也可按 类型+名字 注册并分别注入。"""
    class Product:
        def __init__(self, name: str) -> None:
            self.name = name

    @Bean
    def make_product() -> Product:
        return Product('default')

    @Bean('special')
    def make_special_product() -> Product:
        return Product('special')

    assert inject(Product).name == 'default'
    assert inject(Product, 'special').name == 'special'


def test_bean_requires_return_annotation():
    """@Bean 工厂函数必须写返回类型注解，否则明确报错（无法确定注册类型）。"""
    with pytest.raises(AssertionError, match='must have a return type annotation'):

        @Bean
        def no_annotation():
            return 1

    with pytest.raises(AssertionError, match='must have a return type annotation'):

        @Bean('named')
        def no_annotation_named():
            return 1


def test_prefix_di_isolation():
    """@Prefix 内层是独立实例：不继承外层类属性依赖，只能看到自己声明的。"""
    class OuterService:
        def __init__(self) -> None:
            self.value = 'outer'

    class InnerService:
        def __init__(self) -> None:
            self.value = 'inner'

    Injectable(OuterService)
    Injectable(InnerService)

    @Controller('/unit-prefix-di')
    class PrefixController:
        outer: OuterService

        @Get('/outer')
        def outer_endpoint(self):
            return {'value': self.outer.value}

        @Prefix('/nested')
        class Inner:
            inner: InnerService

            @Get('/inner')
            def inner_endpoint(self):
                return {'value': self.inner.value}

            @Get('/probe')
            def nested_probe(self):
                return {'has_outer': hasattr(self, 'outer')}

    app, _ = provide_app(controllers=[PrefixController])
    client = TestClient(app)

    assert client.get('/unit-prefix-di/outer').json() == {'value': 'outer'}
    assert client.get('/unit-prefix-di/nested/inner').json() == {'value': 'inner'}
    # 嵌套 Prefix 使用独立实例，不继承外层的类属性依赖
    assert client.get('/unit-prefix-di/nested/probe').json() == {
        'has_outer': False
    }
