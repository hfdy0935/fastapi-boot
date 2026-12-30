from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_tortoise_utils(test_app1_async_client: AsyncClient):
    # clear
    resp = await test_app1_async_client.delete('/user/all')
    assert resp.status_code == 200

    # get cnt
    resp = await test_app1_async_client.get('/user/all')
    assert resp.status_code == 200
    init_cnt = len(resp.json()['data'])

    # 缺少必填参数
    resp = await test_app1_async_client.get('/user')
    assert resp.status_code == 422

    resp = await test_app1_async_client.post(
        '/user', json={'id': 1, 'name': 'zhangsan'}
    )
    assert resp.status_code == 422

    # create
    resp = await test_app1_async_client.post(
        '/user', json={'id': 1, 'name': 'zhangsan', 'age': 20}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 1

    resp = await test_app1_async_client.get('/user/all')
    assert resp.status_code == 200
    assert len(resp.json()['data']) == init_cnt + 1

    resp = await test_app1_async_client.get('/user/cnt')
    assert resp.status_code == 200
    assert resp.json()['data'] == init_cnt + 1

    # get by name
    resp = await test_app1_async_client.get('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    user = resp.json()['data'][0]
    assert user['name'] == 'zhangsan'
    assert user['age'] == 20

    # update age
    resp = await test_app1_async_client.put(
        '/user', json={'id': 1, 'name': 'zhangsan', 'age': 21}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 1

    resp = await test_app1_async_client.get('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    assert resp.json()['data'][0]['age'] == 21

    # update not exists
    resp = await test_app1_async_client.put(
        '/user', json={'id': 1, 'name': 'nobody', 'age': 21}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 0

    # 注入式参数只会当作普通值参与参数绑定，不会改写查询条件
    resp = await test_app1_async_client.get(
        '/user', params={'name': 'a" or "1"="1'}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == []

    # delete by name
    resp = await test_app1_async_client.delete('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    assert resp.json()['data'] == 1
