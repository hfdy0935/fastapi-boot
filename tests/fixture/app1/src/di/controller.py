from typing import Annotated

from fastapi_boot import Controller, Get, inject
from shared import BaseResp
from .service import ChineseGreeterService, EnglishGreeterService, GreetingPackService


@Controller('/di', tags=['依赖注入'])
class DIController:
    # 类属性命名注入
    english: Annotated[EnglishGreeterService, 'english']

    # 构造函数注入：与类属性注入混用
    def __init__(self, pack: GreetingPackService) -> None:
        self.pack = pack

    @Get('/greet', response_model=BaseResp[str])
    def greet(self, name: str):
        """命名依赖注入与集合注入示例"""
        chinese = inject(ChineseGreeterService, 'chinese')
        text = ' / '.join(
            [
                self.english.greet(name),
                chinese.greet(name),
                '/'.join(self.pack.all_text()),
            ]
        )
        return BaseResp(data=text)
