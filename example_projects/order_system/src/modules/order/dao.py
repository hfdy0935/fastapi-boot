from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select, Update
from src.shared.models import Order
from src.modules.order.schema import OrderCreate, OrderVO


@Injectable
class OrderDao:
    @Insert(
        'insert into "{table}" (user_id, dish_id, quantity, status) '
        "values ({order.user_id}, {order.dish_id}, {order.quantity}, 'created')"
    ).fill(table=Order.Meta.table)
    async def create(self, order: OrderCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=Order.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[OrderVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=Order.Meta.table)
    async def get_by_id(self, id: int) -> OrderVO: ...

    @Select(
        'select * from "{table}" where user_id={user_id} '
        'order by id limit {limit} offset {offset}'
    ).fill(table=Order.Meta.table)
    async def get_by_user(
        self, user_id: int, offset: int, limit: int
    ) -> list[OrderVO]: ...

    @Select(
        'select * from "{table}" where dish_id={dish_id} '
        'order by id limit {limit} offset {offset}'
    ).fill(table=Order.Meta.table)
    async def get_by_dish(
        self, dish_id: int, offset: int, limit: int
    ) -> list[OrderVO]: ...

    @Select('select count(*) as cnt from "{table}"').fill(table=Order.Meta.table)
    async def count(self) -> list[dict]: ...

    @Select('select count(*) as cnt from "{table}" where status={status}').fill(
        table=Order.Meta.table
    )
    async def count_by_status(self, status: str) -> list[dict]: ...

    @Select(
        'select dish_id, sum(quantity) as sales from "{table}" '
        "where status='created' group by dish_id"
    ).fill(table=Order.Meta.table)
    async def sales_by_dish(self) -> list[dict]: ...

    @Update('update "{table}" set status={status} where id={id}').fill(
        table=Order.Meta.table
    )
    async def update_status(self, id: int, status: str) -> int: ...
