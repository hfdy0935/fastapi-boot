from pydantic import BaseModel


class DishRankVO(BaseModel):
    id: int
    name: str
    price: int
    stock: int
    sales: int
