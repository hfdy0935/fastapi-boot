from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Sql, Select, Insert, Update, Delete

from src.test_project.app1.modules.tortoise.model import User, UserDTO, UserVO


# 函数装饰器
@Select('select * from {user}').fill(user=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...


# 函数调用
async def get_user_by_name(name: str) -> list[UserVO]:
    return await (
        Select('select * from {user} where name={name}')
        .fill(user=User.Meta.table)
        .execute(list[UserVO], name=name)
    )


async def count_user() -> int:
    _, rows = await (
        Sql('select count(*) as cnt from {table}')
        .fill(table=User.Meta.table)
        .execute()
    )
    return rows[0]['cnt']


@Injectable
class UserDao:

    # 方法装饰器
    @Insert("""
    insert into {table} (name,age) values({user.name}, {user.age})
    """).fill(table=User.Meta.table)
    async def create(self, user: UserDTO) -> int: ...

    @Update('update {table} set age={user.age} where name={user.name}').fill(
        table=User.Meta.table
    )
    async def update_age(self, user: UserDTO) -> int: ...

    async def delete_by_name(self, name: str) -> int:
        return await (
            Delete('delete from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(name=name)
        )

    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...
