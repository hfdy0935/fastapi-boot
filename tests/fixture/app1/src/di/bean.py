from typing import Annotated

from fastapi_boot import Bean


class Greeting:
    def __init__(self, text: str) -> None:
        self.text = text


class GreetingConfig:
    def __init__(self, prefix: str) -> None:
        self.prefix = prefix


@Bean
def default_greeting_config() -> GreetingConfig:
    return GreetingConfig('hello')


@Bean('hello')
def hello_greeting() -> Greeting:
    return Greeting('hello')


@Bean('你好')
def chinese_greeting() -> Greeting:
    return Greeting('你好')


@Bean('问候语')
def greeting_list(
    h: Annotated[Greeting, 'hello'], c: Annotated[Greeting, '你好']
) -> list[Greeting]:
    return [h, c]
