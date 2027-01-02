from fastapi import HTTPException

from fastapi_boot import Controller, Delete, Get, Prefix, Put, use_dep
from shared import BaseResp
from .hooks import use_item_exists, use_item_name
from .model import ItemUpdateBody
from .service import ItemService


@Controller('/items', tags=['公共依赖'])
class ItemController:
    # 路径参数校验只属于按路径取物品的接口（GET/DELETE），拆进本层；
    # PUT 的 item_id 走请求体，不受外层 use_dep 路径校验影响
    @Prefix()
    class ByPath:
        item_service: ItemService
        item_id = use_dep(use_item_exists)

        @Get('/{item_id}', response_model=BaseResp[str])
        async def get_item(self):
            """use_dep 校验路径参数后返回物品名"""
            return BaseResp(data=self.item_service.name(self.item_id))

        @Delete('/{item_id}', response_model=BaseResp[bool])
        async def delete_item(self):
            """删除物品：同样依赖本层 use_dep 的 item_id 校验"""
            return BaseResp(data=self.item_service.remove(self.item_id))

    @Prefix()
    class UpdateItemController:
        """PUT 的 item_id 与 name 都走请求体：独立成层"""

        item_service: ItemService

        @Put(response_model=BaseResp[str])
        async def update_item_name(self, body: ItemUpdateBody):
            """更新物品名"""
            if not self.item_service.exist(body.item_id):
                raise HTTPException(status_code=404, detail='物品不存在')
            return BaseResp(data=self.item_service.rename(body.item_id, body.name))

    @Prefix('/composed')
    class ComposedItemController:
        item_name = use_dep(use_item_name)

        @Get('/{item_id}', response_model=BaseResp[str])
        async def get_composed_item(self):
            """use_dep 依赖函数之间可以互相依赖"""
            return BaseResp(data=self.item_name)
