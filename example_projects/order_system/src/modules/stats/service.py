from fastapi_boot.core import Injectable
from src.modules.menu.dao import MenuDao
from src.modules.order.dao import OrderDao
from src.modules.stats.schema import StatsVO
from src.modules.user.dao import UserDao


@Injectable
class StatsService:
    user_dao: UserDao
    menu_dao: MenuDao
    order_dao: OrderDao

    async def overview(self) -> StatsVO:
        user_rows = await self.user_dao.count()
        dish_rows = await self.menu_dao.count()
        stock_rows = await self.menu_dao.total_stock()
        order_rows = await self.order_dao.count()
        cancelled_rows = await self.order_dao.count_by_status('cancelled')
        return StatsVO(
            users=int(user_rows[0]['cnt']),
            dishes=int(dish_rows[0]['cnt']),
            orders=int(order_rows[0]['cnt']),
            cancelled_orders=int(cancelled_rows[0]['cnt']),
            total_stock=int(stock_rows[0]['total']),
        )
