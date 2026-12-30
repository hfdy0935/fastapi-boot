from fastapi_boot.core import Injectable


@Injectable
class ItemService:
    def __init__(self) -> None:
        self.items = {1: '苹果', 2: '香蕉'}

    def exist(self, item_id: int) -> bool:
        return item_id in self.items

    def name(self, item_id: int) -> str:
        return self.items[item_id]
