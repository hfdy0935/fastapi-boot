from pydantic import BaseModel, Field


class DishCreate(BaseModel):
    name: str = Field(max_length=50)
    price: int = Field(gt=0)
    stock: int = Field(ge=0)


class DishVO(BaseModel):
    id: int
    name: str
    price: int
    stock: int
