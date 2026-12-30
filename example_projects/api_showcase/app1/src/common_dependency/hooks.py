from typing import Annotated

from fastapi import HTTPException, Path
from fastapi_boot.core import inject

from .service import ItemService


def use_item_exists(item_id: Annotated[int, Path()]) -> int:
    """确保路径参数对应的物品存在，不存在时返回 404"""
    item_service = inject(ItemService)
    if not item_service.exist(item_id):
        raise HTTPException(status_code=404, detail='Item Not Found')
    return item_id
