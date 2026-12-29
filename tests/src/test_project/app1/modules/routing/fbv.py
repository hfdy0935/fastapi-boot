from fastapi_boot.core import Controller, Get
from src.test_project.shared import BaseResp


# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀
@Get('/bare', response_model=BaseResp[dict[str, str]], tags=['路由与视图'])
def bare_get(q: str):
    """顶层 FBV 接口"""
    return BaseResp(data={'q': q})


# 链式 FBV：挂在 Controller 上，共享 Controller 前缀
@Controller('/fbv', tags=['路由与视图']).put('', response_model=BaseResp[str])
async def fbv_put():
    """链式 FBV 接口"""
    return BaseResp(data='fbv_put')


@Controller('/mcp1', tags=['路由与视图']).get(
    '/get', response_model=BaseResp[dict[str, str]]
)
def get_mcp1(name: str):
    """链式 Controller GET 接口"""
    return BaseResp(data={'name': name})


fbv_controllers = [bare_get, fbv_put, get_mcp1]
