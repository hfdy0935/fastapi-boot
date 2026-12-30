from typing import Annotated

from fastapi import Header, HTTPException


def use_current_user_id(
    authorization: Annotated[
        str | None,
        Header(
            alias='Authorization',
            examples={'demo': {'value': 'Bearer 1'}},  # type: ignore[arg-type]
        ),
    ] = None,
) -> int:
    """从 Authorization 头解析 Bearer 后的用户 ID（演示用法）；缺失或非法返回 401"""
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(
            status_code=401, detail='Missing or invalid Authorization header'
        )
    token = authorization[len('Bearer ') :].strip()
    try:
        user_id = int(token)
    except ValueError:
        raise HTTPException(status_code=401, detail='Invalid token')
    if user_id <= 0:
        raise HTTPException(status_code=401, detail='Invalid token')
    return user_id
