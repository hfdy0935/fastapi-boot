from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import Controller, Get, Post
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.user.schema import UserCreate, UserVO
from src.order_system.modules.user.service import UserService


@Controller('/users', tags=['用户'])
class UserController:
    user_service: UserService

    @Get('/all', response_model=BaseResp[list[UserVO]])
    async def get_all_users(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部用户"""
        return BaseResp(
            data=await self.user_service.get_all(page['offset'], page['limit'])
        )

    @Get('/{user_id}', response_model=BaseResp[UserVO])
    async def get_user(self, user_id: int):
        """查询用户详情"""
        user = await self.user_service.get_by_id(user_id)
        if user is None:
            raise HTTPException(status_code=404, detail='User Not Found')
        return BaseResp(data=user)

    @Post(response_model=BaseResp[int])
    async def create_user(self, dto: UserCreate):
        """创建用户"""
        return BaseResp(data=await self.user_service.create(dto))
