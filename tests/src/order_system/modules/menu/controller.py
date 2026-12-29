from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import Controller, Get, Post
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.menu.schema import DishCreate, DishVO
from src.order_system.modules.menu.service import MenuService


@Controller('/menu', tags=['菜品'])
class MenuController:
    menu_service: MenuService

    @Get('/dishes', response_model=BaseResp[list[DishVO]])
    async def get_all_dishes(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部菜品"""
        return BaseResp(
            data=await self.menu_service.get_all(page['offset'], page['limit'])
        )

    @Get('/dishes/{dish_id}', response_model=BaseResp[DishVO])
    async def get_dish(self, dish_id: int):
        """查询菜品详情"""
        dish = await self.menu_service.get_by_id(dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(data=dish)

    @Post('/dishes', response_model=BaseResp[int])
    async def create_dish(self, dto: DishCreate):
        """新增菜品"""
        return BaseResp(data=await self.menu_service.create(dto))
