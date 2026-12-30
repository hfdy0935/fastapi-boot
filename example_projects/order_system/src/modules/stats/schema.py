from pydantic import BaseModel


class StatsVO(BaseModel):
    users: int
    dishes: int
    orders: int
    cancelled_orders: int
    total_stock: int
