from pydantic import BaseModel


class ItemUpdateBody(BaseModel):
    item_id: int
    name: str
