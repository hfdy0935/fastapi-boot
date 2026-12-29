from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select
from src.order_system.shared.models import User
from src.order_system.modules.user.schema import UserCreate, UserVO


@Injectable
class UserDao:
    @Insert(
        'insert into "{table}" (name, phone) '
        'values ({user.name}, {user.phone})'
    ).fill(table=User.Meta.table)
    async def create(self, user: UserCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=User.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[UserVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
