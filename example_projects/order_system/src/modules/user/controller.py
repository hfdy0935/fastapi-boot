from fastapi import HTTPException
from fastapi_boot import Controller, Get, Post, Prefix, use_dep
from src.shared.hooks.use_pagination import use_pagination
from src.shared.schema import BaseResp
from src.modules.order.schema import OrderVO
from src.modules.order.service import OrderService
from src.modules.user.schema import UserCreate, UserVO
from src.modules.user.service import UserService


@Controller('/users', tags=['用户'])
class UserController:
    user_service: UserService
    order_service: OrderService

    @Get('/{user_id}', response_model=BaseResp[UserVO])
    async def get_user(self, user_id: int):
        """查询用户详情"""
        user = await self.user_service.get_by_id(user_id)
        if user is None:
            raise HTTPException(status_code=404, detail='User Not Found')
        return BaseResp(data=user)

    # 列表类查询才需要分页：分页依赖只声明在这一层，详情与创建接口不受影响
    @Prefix()
    class Paginated:
        page_info = use_dep(use_pagination)

        @Get('/all', response_model=BaseResp[list[UserVO]])
        async def get_all_users(self):
            """查询全部用户"""
            return BaseResp(
                data=await self.user_service.get_all(
                    self.page_info['offset'], self.page_info['limit']
                )
            )

        @Get('/{user_id}/orders', response_model=BaseResp[list[OrderVO]])
        async def get_user_orders(self, user_id: int):
            """查询用户的订单列表"""
            if await self.user_service.get_by_id(user_id) is None:
                raise HTTPException(status_code=404, detail='User Not Found')
            return BaseResp(
                data=await self.order_service.get_by_user(
                    user_id, self.page_info['offset'], self.page_info['limit']
                )
            )

    @Post(response_model=BaseResp[int])
    async def create_user(self, dto: UserCreate):
        """创建用户"""
        return BaseResp(data=await self.user_service.create(dto))
