from fastapi_boot.core import Controller, Get, Post
from src.schema import UserDTO, UserVO
from src.service import UserService


@Controller('/user')
class UserController:
    service: UserService

    # 静态路径写在动态路径之前
    @Get('/adults')
    async def adults(self) -> list[UserVO]:
        return await self.service.older_than(18)

    @Get('/{user_id}')
    async def get_user(self, user_id: int) -> UserVO | None:
        return await self.service.get_by_id(user_id)

    @Post()
    async def create(self, dto: UserDTO) -> int:
        return await self.service.create(dto)
