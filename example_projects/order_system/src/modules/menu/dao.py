from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select, Update
from src.shared.models import Dish
from src.modules.menu.schema import DishCreate, DishVO


@Injectable
class MenuDao:
    @Insert('insert into "{table}" (name, price, stock) values ({dish.name}, {dish.price}, {dish.stock})').fill(
        table=Dish.Meta.table
    )
    async def create(self, dish: DishCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=Dish.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[DishVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=Dish.Meta.table)
    async def get_by_id(self, id: int) -> DishVO: ...

    @Select('select count(*) as cnt from "{table}"').fill(table=Dish.Meta.table)
    async def count(self) -> list[dict]: ...

    @Select('select coalesce(sum(stock), 0) as total from "{table}"').fill(
        table=Dish.Meta.table
    )
    async def total_stock(self) -> list[dict]: ...

    @Update('update "{table}" set stock = stock - {quantity} where id={id}').fill(
        table=Dish.Meta.table
    )
    async def reduce_stock(self, id: int, quantity: int) -> int: ...

    @Update('update "{table}" set stock = stock + {quantity} where id={id}').fill(
        table=Dish.Meta.table
    )
    async def increase_stock(self, id: int, quantity: int) -> int: ...
