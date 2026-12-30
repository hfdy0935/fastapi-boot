from fastapi import HTTPException
from fastapi_boot.core import Injectable
from src.modules.menu.service import MenuService
from src.modules.order.dao import OrderDao
from src.modules.order.schema import OrderCreate, OrderVO
from src.modules.user.service import UserService


@Injectable
class OrderService:
    order_dao: OrderDao
    menu_service: MenuService
    user_service: UserService

    async def create_order(self, dto: OrderCreate, current_user_id: int) -> int:
        # 只能以当前登录用户身份下单，禁止替他人下单
        if dto.user_id != current_user_id:
            raise HTTPException(status_code=403, detail='Forbidden')
        if await self.user_service.get_by_id(dto.user_id) is None:
            raise HTTPException(status_code=404, detail='User Not Found')
        dish = await self.menu_service.get_by_id(dto.dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        if not await self.menu_service.has_stock(dto.dish_id, dto.quantity):
            raise HTTPException(status_code=400, detail='Out of stock')
        line_cnt = await self.order_dao.create(dto)
        await self.menu_service.reduce_stock(dto.dish_id, dto.quantity)
        return line_cnt

    async def cancel_order(self, order_id: int, current_user_id: int) -> OrderVO:
        order = await self.order_dao.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        # 只能取消自己的订单
        if order.user_id != current_user_id:
            raise HTTPException(status_code=403, detail='Forbidden')
        if order.status != 'created':
            raise HTTPException(status_code=400, detail='Order Already Cancelled')
        await self.order_dao.update_status(order_id, 'cancelled')
        await self.menu_service.increase_stock(order.dish_id, order.quantity)
        updated = await self.order_dao.get_by_id(order_id)
        if updated is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        return updated

    async def get_all(self, offset: int, limit: int) -> list[OrderVO]:
        return await self.order_dao.get_all(offset, limit)

    async def get_by_id(self, order_id: int) -> OrderVO | None:
        return await self.order_dao.get_by_id(order_id)

    async def get_by_user(
        self, user_id: int, offset: int, limit: int
    ) -> list[OrderVO]:
        return await self.order_dao.get_by_user(user_id, offset, limit)

    async def get_by_dish(
        self, dish_id: int, offset: int, limit: int
    ) -> list[OrderVO]:
        return await self.order_dao.get_by_dish(dish_id, offset, limit)
