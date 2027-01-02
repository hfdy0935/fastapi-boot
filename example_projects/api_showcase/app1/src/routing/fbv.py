from fastapi_boot import Controller, Get
from shared import BaseResp


# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀
@Get('/bare', response_model=BaseResp[dict[str, str]], tags=['路由与视图'])
def bare_get(q: str):
    """顶层 FBV 接口"""
    return BaseResp(data={'q': q})


# 链式 FBV：挂在 Controller 上，共享 Controller 前缀
# 不同请求方法视为同一种方式，这里只保留一个演示
@Controller('/fbv', tags=['路由与视图']).get('', response_model=BaseResp[str])
async def fbv_get():
    """链式 FBV 接口"""
    return BaseResp(data='fbv_get')


fbv_controllers = [bare_get, fbv_get]
