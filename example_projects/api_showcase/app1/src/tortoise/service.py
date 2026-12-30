from fastapi_boot.core import Injectable
from .dao import (
    UserDao,
    get_all_user,
    get_user_by_name,
    count_user,
)
from .model import UserDTO, UserVO


@Injectable
class UserService:
    user_dao: UserDao

    async def get_all(self) -> list[UserVO]:
        return await get_all_user()

    async def get_by_name(self, name: str) -> list[UserVO]:
        return await get_user_by_name(name)

    async def count(self) -> int:
        return await count_user()

    async def create(self, user: UserDTO) -> int:
        return await self.user_dao.create(user)

    async def update_age(self, user: UserDTO) -> int:
        return await self.user_dao.update_age(user)

    async def delete_by_name(self, name: str) -> int:
        return await self.user_dao.delete_by_name(name)

    async def clear(self) -> int:
        return await self.user_dao.clear()
