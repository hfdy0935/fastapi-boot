from typing import Annotated

from fastapi import Depends, Request
from fastmcp.dependencies import Depends as MCPDepends


def use_default_offset() -> int:
    return 1


def use_offset_with_default(step: int = 2) -> int:
    return step * 10


# use_dep 的依赖函数形参本身是依赖时，endpoint 模式需再写 fastmcp 的 Depends
def use_chained_offset(
    offset: Annotated[int, Depends(use_default_offset), MCPDepends(use_default_offset)],
) -> int:
    return offset * 100


# 获取 user-agent 的依赖函数：route 模式走 HTTP 能解析 Request；endpoint 模式不支持
def use_user_agent(request: Request) -> str:
    return request.headers.get('user-agent', '')
