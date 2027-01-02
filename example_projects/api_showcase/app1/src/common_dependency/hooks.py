from typing import Annotated

from fastapi import Depends, HTTPException, Path
from fastapi_boot import inject

from .service import ItemService


def use_item_exists(item_id: Annotated[int, Path()]) -> int:
    item_service = inject(ItemService)
    if not item_service.exist(item_id):
        raise HTTPException(status_code=404, detail='物品不存在')
    return item_id


def use_item_name(item_id: Annotated[int, Depends(use_item_exists)]) -> str:
    return inject(ItemService).name(item_id)
