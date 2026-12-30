import asyncio

from fastapi import HTTPException, Request
from httpx import ASGITransport, AsyncClient
import pytest

from fastapi_boot.core import Controller, Get, Prefix, provide_app, use_dep


@pytest.mark.asyncio
async def test_use_dep_isolated_across_concurrent_requests():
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

    app = provide_app(controllers=[UseDepController])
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


@pytest.mark.asyncio
async def test_use_dep_sync_endpoint():
    def sync_value(request: Request):
        return request.query_params['value']

    @Controller('/unit-usedep-sync')
    class SyncUseDepController:
        value = use_dep(sync_value)

        @Get('/get')
        def get(self):
            return {'value': self.value}

    app = provide_app(controllers=[SyncUseDepController])
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url='http://test') as client:
        resp = await client.get('/unit-usedep-sync/get', params={'value': 'sync'})

    assert resp.status_code == 200
    assert resp.json() == {'value': 'sync'}


@pytest.mark.asyncio
async def test_prefix_use_dep_isolation():
    def outer_value(request: Request):
        return request.query_params.get('outer', 'outer-default')

    def inner_value(request: Request):
        value = request.query_params.get('inner')
        if value is None:
            raise HTTPException(status_code=400, detail='inner required')
        return value

    @Controller('/unit-prefix-usedep')
    class PrefixController:
        outer = use_dep(outer_value)

        @Get('/outer')
        def outer_endpoint(self):
            return {'value': self.outer}

        @Prefix('/nested')
        class Inner:
            inner = use_dep(inner_value)

            @Get('/inner')
            def inner_endpoint(self):
                return {'value': self.inner}

    app = provide_app(controllers=[PrefixController])
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url='http://test') as client:
        resp = await client.get('/unit-prefix-usedep/outer', params={'outer': 'O'})
        assert resp.status_code == 200
        assert resp.json() == {'value': 'O'}

        # 外层接口不要求内层 use_dep 的参数
        resp = await client.get('/unit-prefix-usedep/outer')
        assert resp.status_code == 200
        assert resp.json() == {'value': 'outer-default'}

        # 内层接口不继承外层 use_dep，只要求自己的 inner 参数
        resp = await client.get('/unit-prefix-usedep/nested/inner')
        assert resp.status_code == 400
        assert resp.json() == {'detail': 'inner required'}

        resp = await client.get(
            '/unit-prefix-usedep/nested/inner',
            params={'inner': 'I', 'outer': 'O'},
        )
        assert resp.status_code == 200
        assert resp.json() == {'value': 'I'}
