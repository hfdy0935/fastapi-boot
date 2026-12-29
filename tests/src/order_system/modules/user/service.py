from fastapi_boot.core import Injectable
from src.order_system.modules.user.dao import UserDao
from src.order_system.modules.user.schema import UserCreate, UserVO


@Injectable
class UserService:
    user_dao: UserDao

    async def create(self, dto: UserCreate) -> int:
        return await self.user_dao.create(dto)

    async def get_all(self, offset: int, limit: int) -> list[UserVO]:
        return await self.user_dao.get_all(offset, limit)

    async def get_by_id(self, user_id: int) -> UserVO | None:
        return await self.user_dao.get_by_id(user_id)
