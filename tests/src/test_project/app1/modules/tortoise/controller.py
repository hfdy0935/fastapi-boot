from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, Put, Delete
from src.test_project.shared import BaseResp
from .service import UserService
from .model import UserDTO, UserVO


@Controller('/user', tags=['Tortoise'])
class UserController:
    user_service: UserService

    @Get('/all', response_model=BaseResp[list[UserVO]])
    async def get_all_user(self):
        """查询全部用户"""
        users = await self.user_service.get_all()
        return BaseResp(data=users)

    @Get('/cnt', response_model=BaseResp[int])
    async def get_user_cnt(self):
        """统计用户数量"""
        cnt = await self.user_service.count()
        return BaseResp(data=cnt)

    @Get(response_model=BaseResp[list[UserVO]])
    async def get_user_by_name(self, name: Annotated[str, Query(description='用户名')]):
        """查询用户"""
        users = await self.user_service.get_by_name(name)
        return BaseResp(data=users)

    @Post(response_model=BaseResp[int])
    async def create_user(self, dto: UserDTO):
        """创建用户"""
        line_cnt = await self.user_service.create(dto)
        return BaseResp(data=line_cnt)

    @Put(response_model=BaseResp[int])
    async def update_user_age(self, dto: UserDTO):
        """更新用户年龄"""
        cnt = await self.user_service.update_age(dto)
        return BaseResp(data=cnt)

    @Delete('/all', response_model=BaseResp[int])
    async def clear_users(self):
        """清空用户"""
        cnt = await self.user_service.clear()
        return BaseResp(data=cnt)

    @Delete(response_model=BaseResp[int])
    async def delete_by_name(self, name: Annotated[str, Query(description='用户名')]):
        """删除用户"""
        cnt = await self.user_service.delete_by_name(name)
        return BaseResp(data=cnt)
