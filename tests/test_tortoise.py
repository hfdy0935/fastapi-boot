import pytest
from tortoise import Tortoise
from tortoise.backends.asyncpg.client import AsyncpgDBClient
from tortoise.backends.mysql.client import MySQLClient

from app1.src.tortoise.model import User, UserVO
from fastapi_boot.tortoise_utils import Delete, Insert, Select, Sql, Update


@pytest.mark.asyncio
async def test_sql_and_select_direct_execute():
    await Sql('insert into user (name, age) values({name}, {age})').execute(
        name='alice', age=30
    )
    await Sql('insert into user (name, age) values({name}, {age})').execute(
        name='bob', age=31
    )

    count_rows, rows = await Sql('select count(*) as cnt from user').execute()
    assert count_rows == 1
    assert rows == [{'cnt': 2}]

    one = await Select('select * from user where name={name}').execute(
        UserVO, name='alice'
    )
    assert isinstance(one, UserVO)
    assert one.name == 'alice'
    assert one.age == 30

    missing = await Select('select * from user where name={name}').execute(
        UserVO, name='nobody'
    )
    assert missing is None

    users = await Select('select * from user').execute(list[UserVO])
    assert [user.name for user in users] == ['alice', 'bob']
    assert all(isinstance(user, UserVO) for user in users)

    raw_rows = await Select('select * from user').execute()
    assert raw_rows[0]['name'] == 'alice'
    assert isinstance(raw_rows[0], dict)

    user_model = await Select('select * from user where name={name}').execute(
        User, name='alice'
    )
    assert isinstance(user_model, User)
    assert user_model.name == 'alice'
    user_models = await Select('select * from user').execute(list[User])
    assert [user.name for user in user_models] == ['alice', 'bob']


def test_sql_placeholder_for_mysql_and_postgresql(monkeypatch):
    mysql_conn = object.__new__(MySQLClient)
    monkeypatch.setattr(Tortoise, 'get_connection', lambda name='default': mysql_conn)

    mysql_sql = Sql('select * from t where a={a} and b={b}')
    assert not mysql_sql.is_sqlite
    assert mysql_sql.is_mysql
    assert not mysql_sql.is_postgresql
    assert mysql_sql.placeholder == '%s'
    mysql_sql._interpolation2placeholder()
    assert mysql_sql.sql == 'select * from t where a=%s and b=%s'

    pg_conn = object.__new__(AsyncpgDBClient)
    monkeypatch.setattr(Tortoise, 'get_connection', lambda name='default': pg_conn)
    pg_sql = Sql('select * from t where a={a} and b={b}')
    assert not pg_sql.is_sqlite
    assert not pg_sql.is_mysql
    assert pg_sql.is_postgresql
    assert pg_sql.placeholder == '%s'
    pg_sql._interpolation2placeholder()
    assert pg_sql.sql == 'select * from t where a=$1 and b=$2'

    # 字符串字面量里的 %s 不应被误替换成 $1
    pg_literal_sql = Sql("select '%s' as literal, {a} as value")
    pg_literal_sql._interpolation2placeholder()
    assert pg_literal_sql.sql == "select '%s' as literal, $1 as value"


def test_sql_fill_replaces_named_placeholders():
    sql = Sql('select * from {table} where id={id}').fill(table='user')
    assert sql.sql == 'select * from user where id={id}'


@pytest.mark.asyncio
async def test_select_single_model_warns_when_multiple_rows():
    await Sql('insert into user (name, age) values({name}, {age})').execute(
        name='alice', age=30
    )
    await Sql('insert into user (name, age) values({name}, {age})').execute(
        name='bob', age=31
    )

    with pytest.warns(UserWarning, match='查到了 2 条结果'):
        first = await Select('select * from user').execute(UserVO)

    assert isinstance(first, UserVO)
    assert first.name == 'alice'


@pytest.mark.asyncio
async def test_select_parameterized_query_does_not_execute_injection():
    await Sql('insert into user (name, age) values({name}, {age})').execute(
        name='alice', age=30
    )

    rows = await Select('select * from user where name={name}').execute(
        list[UserVO], name="alice' or '1'='1"
    )
    assert rows == []


@pytest.mark.asyncio
async def test_insert_update_delete_direct_execute():
    inserted = await Insert(
        'insert into user (name, age) values({name}, {age})'
    ).execute(name='carol', age=20)
    assert inserted == 1

    updated = await Update('update user set age={age} where name={name}').execute(
        age=21, name='carol'
    )
    assert updated == 1

    rows = await Select('select * from user where name={name}').execute(
        list[UserVO], name='carol'
    )
    assert rows[0].age == 21

    deleted = await Delete('delete from user where name={name}').execute(name='carol')
    assert deleted == 1
    assert (
        await Select('select * from user where name={name}').execute(
            list[UserVO], name='carol'
        )
        == []
    )


@pytest.mark.asyncio
async def test_sql_decorator_uses_default_parameter():
    @Sql('select {value} as v')
    async def query(value: str = 'default') -> tuple[int, list[dict]]: ...

    _, rows = await query()
    assert rows == [{'v': 'default'}]

    _, rows = await query(value='override')
    assert rows == [{'v': 'override'}]


@pytest.mark.asyncio
async def test_sql_select_insert_update_delete_decorators():
    class UserDao:
        @Sql('select {dto.name} as name')
        async def query_dto(self, dto: UserVO) -> tuple[int, list[dict]]: ...

        @Select('select * from {table} where name={name}').fill(table=User.Meta.table)
        async def find(self, name: str) -> list[UserVO]: ...

        @Select('select * from {table} where name={name}').fill(table=User.Meta.table)
        async def find_one(self, name: str) -> UserVO: ...

        @Insert('insert into {table} (name, age) values({name}, {age})').fill(
            table=User.Meta.table
        )
        async def create(self, name: str, age: int) -> int: ...

        @Update('update {table} set age={age} where name={name}').fill(
            table=User.Meta.table
        )
        async def update(self, name: str, age: int) -> int: ...

        @Delete('delete from {table} where name={name}').fill(table=User.Meta.table)
        async def delete(self, name: str) -> int: ...

    dao = UserDao()

    _, rows = await dao.query_dto(UserVO(id=1, name='dto-name', age=1))
    assert rows == [{'name': 'dto-name'}]

    assert await dao.create('dave', 22) == 1
    users = await dao.find('dave')
    assert [user.name for user in users] == ['dave']
    assert (await dao.find_one('dave')).age == 22
    assert await dao.find_one('nobody') is None

    assert await dao.update('dave', 23) == 1
    assert (await dao.find_one('dave')).age == 23

    assert await dao.delete('dave') == 1
    assert await dao.find('dave') == []
