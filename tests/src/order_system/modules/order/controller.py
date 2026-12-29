from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import (
    Controller,
    Get,
    Prefix,
    Post,
    use_dep,
    use_http_middleware,
)
from src.order_system.shared.hooks.use_auth import use_current_user_id
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.middlewares.request_log import request_log_middleware
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.order.schema import OrderCreate, OrderVO
from src.order_system.modules.order.service import OrderService


@Controller('/orders', tags=['订单'])
class OrderController:
    order_service: OrderService
    # 日志中间件只作用于本层直接定义的查询接口
    log = use_http_middleware(request_log_middleware)

    @Get('/all', response_model=BaseResp[list[OrderVO]])
    async def get_all_orders(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部订单"""
        return BaseResp(
            data=await self.order_service.get_all(page['offset'], page['limit'])
        )

    @Get('/{order_id}', response_model=BaseResp[OrderVO])
    async def get_order(self, order_id: int):
        """查询订单详情"""
        order = await self.order_service.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        return BaseResp(data=order)

    # 写操作收敛到同一层：该层单独做登录校验与日志，查询接口不受影响
    @Prefix()
    class AuthorizedOrderController:
        order_service: OrderService
        current_user_id: int = use_dep(use_current_user_id)
        log = use_http_middleware(request_log_middleware)

        @Post(response_model=BaseResp[int])
        async def create_order(self, dto: OrderCreate):
            """创建订单"""
            return BaseResp(
                data=await self.order_service.create_order(dto, self.current_user_id)
            )

        @Post('/{order_id}/cancel', response_model=BaseResp[OrderVO])
        async def cancel_order(self, order_id: int):
            """取消订单"""
            return BaseResp(
                data=await self.order_service.cancel_order(
                    order_id, self.current_user_id
                )
            )
