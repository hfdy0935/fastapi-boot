from typing import Literal
from pydantic import BaseModel, Field


class OrderCreate(BaseModel):
    user_id: int
    dish_id: int
    quantity: int = Field(gt=0)


class OrderVO(BaseModel):
    id: int
    user_id: int
    dish_id: int
    quantity: int
    status: Literal['created', 'cancelled']
