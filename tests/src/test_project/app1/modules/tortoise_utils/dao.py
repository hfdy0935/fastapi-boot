from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select, Insert, Delete

from src.test_project.app1.modules.tortoise_utils.model import User, UserDTO, UserVO


# 函数装饰器
@Select('select * from {user}').fill(user=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...


# 函数调用


async def get_user_by_name(name: str):
    return (
        await Select('select * from {user} where name={name}')
        .fill(user=User.Meta.table)
        .execute(list[UserVO], name=name)
    )


@Injectable
class UserDao:

    # 方法装饰器
    @Insert("""
    insert into {table} (name,age) values({user.name}, {user.age})
    """).fill(table=User.Meta.table)
    async def create(self, user: UserDTO): ...

    async def delete_by_name(self, name: str):
        return await (
            Delete('delete from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(name=name)
        )

    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self): ...
