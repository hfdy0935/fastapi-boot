from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select, Update
from src.order_system.shared.models import Order
from src.order_system.modules.order.schema import OrderCreate, OrderVO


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

    @Update('update "{table}" set status={status} where id={id}').fill(
        table=Order.Meta.table
    )
    async def update_status(self, id: int, status: str) -> int: ...
