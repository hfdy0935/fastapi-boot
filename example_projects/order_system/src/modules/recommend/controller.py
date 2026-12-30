from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get
from src.shared.schema import BaseResp
from src.modules.menu.service import MenuService
from src.modules.recommend.schema import DishRankVO
from src.modules.recommend.service import RecommendService


@Controller('/recommend', tags=['推荐'])
class RecommendController:
    recommend_service: RecommendService
    menu_service: MenuService

    @Get('/dishes', response_model=BaseResp[list[DishRankVO]])
    async def get_recommend_dishes(
        self, limit: int = Query(3, ge=1, le=20, description='返回数量')
    ):
        """按销量推荐菜品"""
        return BaseResp(data=await self.recommend_service.top_dishes(limit))

    @Get('/dishes/{dish_id}', response_model=BaseResp[DishRankVO])
    async def get_dish_rank(self, dish_id: int):
        """查询单个菜品的销量排行"""
        if await self.menu_service.get_by_id(dish_id) is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        rank = await self.recommend_service.dish_rank(dish_id)
        if rank is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(data=rank)
