from typing import Annotated

from fastapi_boot.core import Controller, Get, inject
from src.test_project.shared import BaseResp
from .service import ChineseGreeter, EnglishGreeter, GreetingPack


@Controller('/di', tags=['依赖注入'])
class DIController:
    # 类属性命名注入
    english: Annotated[EnglishGreeter, 'english']
    # 构造函数注入了 Bean 集合的服务
    pack: GreetingPack

    @Get('/greet', response_model=BaseResp[str])
    def greet(self, name: str):
        """命名依赖注入与集合注入示例"""
        chinese = inject(ChineseGreeter, 'chinese')
        text = ' / '.join(
            [
                self.english.greet(name),
                chinese.greet(name),
                '/'.join(self.pack.all_text()),
            ]
        )
        return BaseResp(data=text)
