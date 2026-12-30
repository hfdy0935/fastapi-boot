from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Insert, Select, Update
from src.model import User
from src.schema import UserDTO, UserVO

# 三种写法都在本文件：
#   写法一：装饰 DAO 方法，见下方 UserDao 的装饰方法（配合 @Injectable 注入到 Service，推荐）
#   写法二：顶层函数装饰器，见下方 query_older_than（普通函数同样可用，只是没有 self）
#   写法三：直接调用（非装饰器），见下方 UserDao.find_by_name


# 写法二：顶层函数装饰器
@Select('select * from {table} where age>{age}').fill(table=User.Meta.table)
async def query_older_than(age: int) -> list[UserVO]: ...


# 写法一：装饰 DAO 方法
@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...

    @Select('select * from {table} where age>{age}').fill(table=User.Meta.table)
    async def older_than(self, age: int) -> list[UserVO]: ...

    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(
        table=User.Meta.table
    )
    async def create(self, dto: UserDTO) -> int: ...

    @Update('update {table} set age={dto.age} where name={dto.name}').fill(
        table=User.Meta.table
    )
    async def update_age(self, dto: UserDTO) -> int: ...

    @Delete('delete from {table} where name={name}').fill(table=User.Meta.table)
    async def delete_by_name(self, name: str) -> int: ...

    # 写法三：直接调用（非装饰器），execute(期望类型, 参数...)
    async def find_by_name(self, name: str) -> UserVO | None:
        return await (
            Select('select * from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(UserVO, name=name)
        )
