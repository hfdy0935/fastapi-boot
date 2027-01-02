from typing import Annotated

from fastapi_boot import Injectable

from .bean import Greeting, GreetingConfig


@Injectable('english')
class EnglishGreeterService:
    config: GreetingConfig

    def greet(self, name: str) -> str:
        return f'{self.config.prefix}, {name}'


@Injectable('chinese')
class ChineseGreeterService:
    def __init__(self, greeting: Annotated[Greeting, '你好']) -> None:
        self.greeting = greeting

    def greet(self, name: str) -> str:
        return f'{self.greeting.text}，{name}'


@Injectable
class GreetingPackService:
    def __init__(self, greetings: Annotated[list[Greeting], '问候语']) -> None:
        self.greetings = greetings

    def all_text(self) -> list[str]:
        return [greeting.text for greeting in self.greetings]
