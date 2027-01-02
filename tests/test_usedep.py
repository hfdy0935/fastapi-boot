import asyncio

from fastapi import Request
from httpx import ASGITransport, AsyncClient
import pytest

from fastapi_boot import Controller, Get, provide_app, use_dep


@pytest.mark.asyncio
async def test_use_dep_isolated_across_concurrent_requests():
    """并发请求间 use_dep 互不串值（ContextVar 隔离），fixture 单请求测不到。"""
    async def current_value(request: Request):
        await asyncio.sleep(0.01)
        return request.query_params['value']

    @Controller('/unit-usedep')
    class UseDepController:
        value = use_dep(current_value)

        @Get('/get')
        async def get(self):
            # 模拟跨 await 后再读取依赖值，验证 ContextVar 隔离
            await asyncio.sleep(0.02)
            return {'value': self.value}

    app, _ = provide_app(controllers=[UseDepController])
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url='http://test') as client:
        responses = await asyncio.gather(
            *[
                client.get('/unit-usedep/get', params={'value': str(i)})
                for i in range(8)
            ]
        )

    assert [resp.status_code for resp in responses] == [200] * 8
    assert [resp.json()['value'] for resp in responses] == [str(i) for i in range(8)]
