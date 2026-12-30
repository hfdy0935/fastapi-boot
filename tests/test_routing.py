from fastapi import APIRouter, FastAPI, Query, WebSocket
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from fastapi_boot.core import Controller, Get, Post, Prefix, WS, provide_app


@Get('/unit-core-fbv')
def unit_core_fbv(q: str = 'default'):
    return {'q': q}


@WS('/unit-core-ws-top')
async def unit_core_ws_top(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'ok': True})
    await websocket.close()


def test_three_declaration_forms_and_nested_prefix():
    @Controller('/unit-core-chain').get('/ping')
    def chained_ping():
        return 'pong'

    @Controller('/unit-core-cbv')
    class CbvController:
        @Get('/hello')
        def hello(self):
            return {'ok': True}

        @Prefix('/nested')
        class Nested:
            @Get('/ping')
            def ping(self):
                return 'nested-pong'

    app = provide_app(
        controllers=[unit_core_fbv, chained_ping, CbvController]
    )
    client = TestClient(app)

    assert client.get('/unit-core-fbv', params={'q': 'x'}).json() == {'q': 'x'}
    assert client.get('/unit-core-chain/ping').json() == 'pong'
    assert client.get('/unit-core-cbv/hello').json() == {'ok': True}
    assert client.get('/unit-core-cbv/nested/ping').json() == 'nested-pong'


def test_mixed_native_fastapi_and_boot_views():
    @Controller('/unit-mixed-boot')
    class BootController:
        @Get('/hello')
        def hello(self):
            return {'from': 'fastapi-boot'}

    app = provide_app(controllers=[BootController])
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

    returned = provide_app(app=existing, controllers=[ExistingBootController])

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
    @Controller('/unit-reuse')
    class ReuseController:
        @Get('/ping')
        def ping(self):
            return 'pong'

    app1 = provide_app(controllers=[ReuseController])
    app2 = provide_app(controllers=[ReuseController])

    assert TestClient(app1).get('/unit-reuse/ping').json() == 'pong'
    assert TestClient(app2).get('/unit-reuse/ping').json() == 'pong'


def test_route_validation_metadata_and_openapi():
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

    app = provide_app(controllers=[MetaController])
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
    @Controller('/unit-chain-api').api_route('/multi', methods=['GET', 'POST'])
    def chain_multi():
        return {'ok': True}

    @Controller('/unit-chain-ws').websocket('/ws')
    async def chain_ws(websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'ok': True})
        await websocket.close()

    app = provide_app(controllers=[unit_core_ws_top, chain_multi, chain_ws])
    client = TestClient(app)

    assert client.get('/unit-chain-api/multi').json() == {'ok': True}
    assert client.post('/unit-chain-api/multi').json() == {'ok': True}

    with client.websocket_connect('/unit-core-ws-top') as websocket:
        assert websocket.receive_json() == {'ok': True}
    with client.websocket_connect('/unit-chain-ws/ws') as websocket:
        assert websocket.receive_json() == {'ok': True}
