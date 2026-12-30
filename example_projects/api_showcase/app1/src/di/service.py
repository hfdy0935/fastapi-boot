from typing import Annotated

from fastapi_boot.core import Bean, Injectable


class GreetingConfig:
    def __init__(self, prefix: str) -> None:
        self.prefix = prefix


# 无名 @Bean：按类型注册，供按类型注入
@Bean
def default_greeting_config() -> GreetingConfig:
    return GreetingConfig('hello')


class Greeting:
    def __init__(self, text: str) -> None:
        self.text = text


# 命名 @Bean：按类型 + 名字注册
@Bean('hello')
def hello_greeting() -> Greeting:
    return Greeting('hello')


@Bean('你好')
def chinese_greeting() -> Greeting:
    return Greeting('你好')


# 命名 Bean 也可以是一个集合，用于构造函数注入 list[T]
@Bean('问候语')
def greeting_list(
    h: Annotated[Greeting, 'hello'], c: Annotated[Greeting, '你好']
) -> list[Greeting]:
    return [h, c]


# 类属性注入 + 命名注入
@Injectable('english')
class EnglishGreeter:
    config: GreetingConfig

    def greet(self, name: str) -> str:
        return f'{self.config.prefix}, {name}'


# 构造函数参数注入：按类型 + 名字解析
@Injectable('chinese')
class ChineseGreeter:
    def __init__(self, greeting: Annotated[Greeting, '你好']) -> None:
        self.greeting = greeting

    def greet(self, name: str) -> str:
        return f'{self.greeting.text}，{name}'


# 构造函数注入命名 Bean 集合
@Injectable
class GreetingPack:
    def __init__(self, greetings: Annotated[list[Greeting], '问候语']) -> None:
        self.greetings = greetings

    def all_text(self) -> list[str]:
        return [greeting.text for greeting in self.greetings]
