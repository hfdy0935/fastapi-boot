from fastapi_boot.core import Controller, Get
from src.test_project.shared import BaseResp


@Controller('/hello', tags=['子应用'])
class SubAppController:
    @Get(response_model=BaseResp[str])
    def hello(self):
        """app1 子应用接口"""
        return BaseResp(data='world from subapp1')
