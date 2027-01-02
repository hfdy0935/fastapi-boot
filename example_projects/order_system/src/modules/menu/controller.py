from fastapi import HTTPException
from fastapi_boot import Controller, Get, Post, Prefix, use_dep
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

    @Get('/dishes/{dish_id}', response_model=BaseResp[DishVO])
    async def get_dish(self, dish_id: int):
        """查询菜品详情"""
        dish = await self.menu_service.get_by_id(dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(data=dish)

    # 列表类查询才需要分页：分页依赖只声明在这一层，详情接口不受影响
    @Prefix()
    class Paginated:
        page_info = use_dep(use_pagination)

        @Get('/dishes', response_model=BaseResp[list[DishVO]])
        async def get_all_dishes(self):
            """查询全部菜品"""
            return BaseResp(
                data=await self.menu_service.get_all(
                    self.page_info['offset'], self.page_info['limit']
                )
            )

        @Get('/dishes/{dish_id}/orders', response_model=BaseResp[list[OrderVO]])
        async def get_dish_orders(self, dish_id: int):
            """查询菜品的订单列表"""
            if await self.menu_service.get_by_id(dish_id) is None:
                raise HTTPException(status_code=404, detail='Dish Not Found')
            return BaseResp(
                data=await self.order_service.get_by_dish(
                    dish_id, self.page_info['offset'], self.page_info['limit']
                )
            )

    @Post('/dishes', response_model=BaseResp[int])
    async def create_dish(self, dto: DishCreate):
        """新增菜品"""
        return BaseResp(data=await self.menu_service.create(dto))
