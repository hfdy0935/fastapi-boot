from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import Controller, Get, Post
from src.shared.hooks.use_pagination import use_pagination
from src.shared.schema import BaseResp
from src.modules.menu.schema import DishCreate, DishVO
from src.modules.menu.service import MenuService
from src.modules.order.schema import OrderVO
from src.modules.order.service import OrderService


@Controller('/menu', tags=['菜品'])
class MenuController:
    menu_service: MenuService
    order_service: OrderService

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

    @Get('/dishes/{dish_id}/orders', response_model=BaseResp[list[OrderVO]])
    async def get_dish_orders(
        self,
        dish_id: int,
        page: Annotated[dict[str, int], Depends(use_pagination)],
    ):
        """查询菜品的订单列表"""
        if await self.menu_service.get_by_id(dish_id) is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(
            data=await self.order_service.get_by_dish(
                dish_id, page['offset'], page['limit']
            )
        )

    @Post('/dishes', response_model=BaseResp[int])
    async def create_dish(self, dto: DishCreate):
        """新增菜品"""
        return BaseResp(data=await self.menu_service.create(dto))
