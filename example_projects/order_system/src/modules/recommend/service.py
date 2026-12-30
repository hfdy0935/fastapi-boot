from fastapi_boot.core import Injectable
from src.modules.menu.dao import MenuDao
from src.modules.order.dao import OrderDao
from src.modules.recommend.schema import DishRankVO


@Injectable
class RecommendService:
    menu_dao: MenuDao
    order_dao: OrderDao

    async def _sales_map(self) -> dict[int, int]:
        rows = await self.order_dao.sales_by_dish()
        return {int(row['dish_id']): int(row['sales']) for row in rows}

    async def top_dishes(self, limit: int) -> list[DishRankVO]:
        sales = await self._sales_map()
        dishes = await self.menu_dao.get_all(0, 100)
        ranked = sorted(dishes, key=lambda d: (-sales.get(d.id, 0), d.id))
        return [
            DishRankVO(**dish.model_dump(), sales=sales.get(dish.id, 0))
            for dish in ranked[:limit]
        ]

    async def dish_rank(self, dish_id: int) -> DishRankVO | None:
        dish = await self.menu_dao.get_by_id(dish_id)
        if dish is None:
            return None
        sales = await self._sales_map()
        return DishRankVO(**dish.model_dump(), sales=sales.get(dish_id, 0))
