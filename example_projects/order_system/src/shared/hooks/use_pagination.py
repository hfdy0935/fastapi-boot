from fastapi import Query


def use_pagination(
    page: int = Query(1, ge=1, description='页码，从 1 开始'),
    page_size: int = Query(10, ge=1, le=100, description='每页数量'),
) -> dict[str, int]:
    """公共分页 hook：转换为 SQL 的 offset / limit"""
    return {'offset': (page - 1) * page_size, 'limit': page_size}
