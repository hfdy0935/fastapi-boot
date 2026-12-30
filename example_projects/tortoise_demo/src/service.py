from fastapi_boot.core import Injectable
from src.dao import UserDao
from src.schema import UserDTO, UserVO


@Injectable
class UserService:
    dao: UserDao

    async def get_by_id(self, id: int) -> UserVO | None:
        return await self.dao.get_by_id(id)

    async def older_than(self, age: int) -> list[UserVO]:
        return await self.dao.older_than(age)

    async def create(self, dto: UserDTO) -> int:
        return await self.dao.create(dto)
