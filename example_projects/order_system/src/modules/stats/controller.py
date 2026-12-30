from fastapi_boot.core import Controller, Get
from src.shared.schema import BaseResp
from src.modules.stats.schema import StatsVO
from src.modules.stats.service import StatsService


@Controller('/stats', tags=['统计'])
class StatsController:
    stats_service: StatsService

    @Get('/overview', response_model=BaseResp[StatsVO])
    async def get_overview(self):
        """查询系统概览"""
        return BaseResp(data=await self.stats_service.overview())
