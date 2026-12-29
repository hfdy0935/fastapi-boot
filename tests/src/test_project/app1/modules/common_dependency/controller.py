from fastapi_boot.core import Controller, Get, Prefix, use_dep
from src.test_project.shared import BaseResp
from .hooks import use_item_exists
from .service import ItemService


@Controller('/items', tags=['公共依赖'])
class ItemController:
    @Prefix()
    class ValidatedItemController:
        # 嵌套层不继承外层属性，需要各自声明注入
        item_service: ItemService
        # use_dep 声明在嵌套层，仅本层接口做路径参数校验
        item_id = use_dep(use_item_exists)

        @Get('/{item_id}', response_model=BaseResp[str])
        async def get_item(self):
            """use_dep 校验路径参数后返回物品名"""
            return BaseResp(data=self.item_service.name(self.item_id))
