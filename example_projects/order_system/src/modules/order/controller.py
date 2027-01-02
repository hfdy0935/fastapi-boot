from fastapi import HTTPException
from fastapi_boot import (
    Controller,
    Get,
    Prefix,
    Post,
    use_dep,
    use_http_middleware,
)
from src.shared.hooks.use_auth import use_current_user_id
from src.shared.hooks.use_pagination import use_pagination
from src.shared.middlewares.request_log import request_log_middleware
from src.shared.schema import BaseResp
from src.modules.menu.schema import DishVO
from src.modules.menu.service import MenuService
from src.modules.order.schema import OrderCreate, OrderVO
from src.modules.order.service import OrderService
from src.modules.user.service import UserService


@Controller('/orders', tags=['订单'])
class OrderController:
    order_service: OrderService
    menu_service: MenuService
    user_service: UserService

    @Get('/{order_id}', response_model=BaseResp[OrderVO])
    async def get_order(self, order_id: int):
        """查询订单详情"""
        order = await self.order_service.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        return BaseResp(data=order)

    @Get('/{order_id}/dish', response_model=BaseResp[DishVO])
    async def get_order_dish(self, order_id: int):
        """查询订单对应的菜品"""
        order = await self.order_service.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        dish = await self.menu_service.get_by_id(order.dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(data=dish)

    # 列表类查询才需要分页：分页依赖只声明在这一层，详情接口不受影响
    @Prefix()
    class Paginated:
        page_info = use_dep(use_pagination)
        # 日志中间件只作用于本层直接定义的查询接口
        log = use_http_middleware(request_log_middleware)

        @Get('/all', response_model=BaseResp[list[OrderVO]])
        async def get_all_orders(self):
            """查询全部订单"""
            return BaseResp(
                data=await self.order_service.get_all(
                    self.page_info['offset'], self.page_info['limit']
                )
            )

        @Get('/user/{user_id}', response_model=BaseResp[list[OrderVO]])
        async def get_user_orders(self, user_id: int):
            """查询指定用户的订单"""
            if await self.user_service.get_by_id(user_id) is None:
                raise HTTPException(status_code=404, detail='User Not Found')
            return BaseResp(
                data=await self.order_service.get_by_user(
                    user_id, self.page_info['offset'], self.page_info['limit']
                )
            )

    # 写操作收敛到同一层：该层单独做登录校验与日志，查询接口不受影响
    @Prefix()
    class AuthorizedOrderController:
        order_service: OrderService
        current_user_id: int = use_dep(use_current_user_id)
        log = use_http_middleware(request_log_middleware)

        @Post(response_model=BaseResp[int])
        async def create_order(self, dto: OrderCreate):
            """创建订单"""
            return BaseResp(
                data=await self.order_service.create_order(dto, self.current_user_id)
            )

        @Post('/{order_id}/cancel', response_model=BaseResp[OrderVO])
        async def cancel_order(self, order_id: int):
            """取消订单"""
            return BaseResp(
                data=await self.order_service.cancel_order(
                    order_id, self.current_user_id
                )
            )
