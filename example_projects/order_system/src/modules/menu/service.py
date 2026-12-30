from fastapi_boot.core import Injectable
from src.modules.menu.dao import MenuDao
from src.modules.menu.schema import DishCreate, DishVO


@Injectable
class MenuService:
    menu_dao: MenuDao

    async def create(self, dto: DishCreate) -> int:
        return await self.menu_dao.create(dto)

    async def get_all(self, offset: int, limit: int) -> list[DishVO]:
        return await self.menu_dao.get_all(offset, limit)

    async def get_by_id(self, dish_id: int) -> DishVO | None:
        return await self.menu_dao.get_by_id(dish_id)

    async def has_stock(self, dish_id: int, quantity: int) -> bool:
        dish = await self.menu_dao.get_by_id(dish_id)
        return dish is not None and dish.stock >= quantity

    async def reduce_stock(self, dish_id: int, quantity: int) -> int:
        return await self.menu_dao.reduce_stock(dish_id, quantity)

    async def increase_stock(self, dish_id: int, quantity: int) -> int:
        return await self.menu_dao.increase_stock(dish_id, quantity)
