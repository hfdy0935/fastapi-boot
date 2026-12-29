from fastapi_boot.core import (
    Controller,
    Get,
    Head,
    Options,
    Patch,
    Post,
    Prefix,
    Req,
    Trace,
)
from src.test_project.shared import BaseResp


@Controller('/cbv', tags=['路由与视图'])
class EndpointController:
    @Get(response_model=BaseResp[str])
    def cbv_get(self):
        """CBV 基础 GET 接口"""
        return BaseResp(data='cbv_get')

    @Req('/multi', methods=['GET', 'POST'], response_model=BaseResp[str])
    def multi_method(self):
        """多方法路由接口"""
        return BaseResp(data='multi_method')

    @Head('/head')
    def cbv_head(self):
        """HEAD 接口（无响应体）"""
        return None

    @Patch('/patch', response_model=BaseResp[str])
    def cbv_patch(self):
        """PATCH 接口"""
        return BaseResp(data='patch')

    @Options('/options', response_model=BaseResp[str])
    def cbv_options(self):
        """OPTIONS 接口"""
        return BaseResp(data='options')

    @Trace('/trace', response_model=BaseResp[str])
    def cbv_trace(self):
        """TRACE 接口"""
        return BaseResp(data='trace')

    # 演示 @Prefix 可以任意层级嵌套，路径会逐层拼接
    @Prefix('/prefix1')
    class _:
        @Prefix('/prefix2')
        class _:
            @Prefix('/prefix3')
            class _:
                @Prefix('/prefix4')
                class _:
                    @Prefix('/prefix5')
                    class _:
                        @Prefix('/prefix6')
                        class _:
                            @Prefix('/prefix7')
                            class _:
                                @Post(response_model=BaseResp[str])
                                async def cbv_prefix_post(self):
                                    """多层 Prefix 嵌套接口"""
                                    return BaseResp(data='cbv_prefix_post')
