from fastapi import APIRouter, FastAPI, Query, WebSocket
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from fastapi_boot import Controller, Get, Post, provide_app


@Get('/unit-core-fbv')
def unit_core_fbv(q: str = 'default'):
    return {'q': q}


def test_mixed_native_fastapi_and_boot_views():
    """路由可混用：boot 的 Controller 与原生 FastAPI / APIRouter 共存互通。"""
    @Controller('/unit-mixed-boot')
    class BootController:
        @Get('/hello')
        def hello(self):
            return {'from': 'fastapi-boot'}

    app, _ = provide_app(controllers=[BootController])
    assert isinstance(app, FastAPI)

    @app.get('/unit-mixed-native')
    def native_route():
        return {'from': 'fastapi'}

    router = APIRouter(prefix='/unit-mixed-router')

    @router.get('/ping')
    def ping():
        return 'pong'

    app.include_router(router)
    client = TestClient(app)

    assert client.get('/unit-mixed-native').json() == {'from': 'fastapi'}
    assert client.get('/unit-mixed-router/ping').json() == 'pong'
    assert client.get('/unit-mixed-boot/hello').json() == {
        'from': 'fastapi-boot'
    }
    assert client.get('/docs').status_code == 200

    # 传入已有 app 时只追加挂载，不替换实例与已有配置
    existing = FastAPI(title='Existing App')

    @existing.get('/unit-existing-native-before')
    def native_before():
        return 'before'

    @Controller('/unit-existing-boot')
    class ExistingBootController:
        @Get('/hello')
        def hello(self):
            return 'boot'

    returned, _ = provide_app(app=existing, controllers=[ExistingBootController])

    @returned.get('/unit-existing-native-after')
    def native_after():
        return 'after'

    assert returned is existing
    assert returned.title == 'Existing App'

    existing_client = TestClient(existing)
    assert existing_client.get('/unit-existing-native-before').json() == 'before'
    assert existing_client.get('/unit-existing-boot/hello').json() == 'boot'
    assert existing_client.get('/unit-existing-native-after').json() == 'after'


def test_same_controller_can_be_mounted_to_multiple_apps():
    """同一个 Controller 类可被多个 app 各自挂载，互不干扰。"""
    @Controller('/unit-reuse')
    class ReuseController:
        @Get('/ping')
        def ping(self):
            return 'pong'

    app1, _ = provide_app(controllers=[ReuseController])
    app2, _ = provide_app(controllers=[ReuseController])

    assert TestClient(app1).get('/unit-reuse/ping').json() == 'pong'
    assert TestClient(app2).get('/unit-reuse/ping').json() == 'pong'


def test_route_validation_metadata_and_openapi():
    """路由参数透传：response_model/status_code/summary/tags 进 OpenAPI，并触发 422 校验。"""
    class ItemDTO(BaseModel):
        name: str
        price: int = Field(gt=0)

    @Controller('/unit-meta')
    class MetaController:
        @Get(
            '/items/{item_id}',
            response_model=ItemDTO,
            tags=['UnitMeta'],
            summary='Get item',
        )
        def get_item(self, item_id: int, q: str = Query(...)):
            return ItemDTO(name=q, price=item_id)

        @Post('/items', response_model=ItemDTO, status_code=201)
        def create_item(self, dto: ItemDTO):
            return dto

    app, _ = provide_app(controllers=[MetaController])
    client = TestClient(app)

    resp = client.get('/unit-meta/items/2', params={'q': 'book'})
    assert resp.status_code == 200
    assert resp.json() == {'name': 'book', 'price': 2}

    assert client.get('/unit-meta/items/2').status_code == 422
    assert client.get('/unit-meta/items/abc', params={'q': 'book'}).status_code == 422

    resp = client.post('/unit-meta/items', json={'name': 'pen', 'price': 3})
    assert resp.status_code == 201
    assert resp.json() == {'name': 'pen', 'price': 3}

    assert client.post(
        '/unit-meta/items', json={'name': 'pen', 'price': 0}
    ).status_code == 422

    openapi = client.get('/openapi.json').json()
    path = openapi['paths']['/unit-meta/items/{item_id}']['get']
    assert path['summary'] == 'Get item'
    assert path['tags'] == ['UnitMeta']


def test_chained_controller_api_route_and_websocket():
    """链式写法：Controller().api_route 多方法路由与 Controller().websocket 路由。"""
    @Controller('/unit-chain-api').api_route('/multi', methods=['GET', 'POST'])
    def chain_multi():
        return {'ok': True}

    @Controller('/unit-chain-ws').websocket('/ws')
    async def chain_ws(websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'ok': True})
        await websocket.close()

    app, _ = provide_app(controllers=[chain_multi, chain_ws])
    client = TestClient(app)

    assert client.get('/unit-chain-api/multi').json() == {'ok': True}
    assert client.post('/unit-chain-api/multi').json() == {'ok': True}

    with client.websocket_connect('/unit-chain-ws/ws') as websocket:
        assert websocket.receive_json() == {'ok': True}


def test_package_root_reexports_core_apis():
    """包根导出与 core 导出的是同一批对象（避免两处重复定义）。"""
    import fastapi_boot
    import fastapi_boot.core as core

    exported = (
        'Injectable',
        'Bean',
        'provide_app',
        'use_dep',
        'use_http_middleware',
        'use_ws_middleware',
        'inject',
        'Controller',
        'Delete',
        'Get',
        'Head',
        'Options',
        'Patch',
        'Post',
        'Prefix',
        'Put',
        'Req',
        'Trace',
        'WS',
    )
    for name in exported:
        assert getattr(fastapi_boot, name) is getattr(core, name)
