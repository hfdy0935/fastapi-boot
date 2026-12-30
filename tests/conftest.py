from httpx import ASGITransport, AsyncClient
from fastapi.testclient import TestClient
import pytest
import pytest_asyncio
from tortoise import Tortoise
from fixture.app import app

from fastapi_boot.core.stores import (
    app_task_store,
    dep_store,
    use_dep_record_store,
)


@pytest.fixture(autouse=True)
def isolate_global_stores():
    """每个测试用例结束后还原全局 Store，避免测试间相互污染。"""
    type_deps = dep_store.type_deps.copy()
    name_deps = {tp: dict(names) for tp, names in dep_store.name_deps.items()}
    tasks = {key: list(task_list) for key, task_list in app_task_store.tasks.items()}
    use_dep_ids = set(use_dep_record_store.record)

    yield

    dep_store.type_deps.clear()
    dep_store.type_deps.update(type_deps)
    dep_store.name_deps.clear()
    dep_store.name_deps.update(name_deps)
    app_task_store.tasks.clear()
    app_task_store.tasks.update(tasks)
    use_dep_record_store.record.clear()
    use_dep_record_store.record.update(use_dep_ids)


@pytest.fixture(scope='module')
def app_instance():
    yield app


@pytest.fixture(scope='module')
def test_app1_client():
    client = TestClient(app, base_url='http://test/app1')
    yield client


@pytest.fixture(scope='module')
def test_app2_client():
    client = TestClient(app, base_url='http://test/app2')
    yield client


@pytest.fixture(scope='module')
def test_app1_async_client():
    ac = AsyncClient(transport=ASGITransport(app=app), base_url="http://test1/app1")
    yield ac


@pytest.fixture(scope='module')
def test_app2_async_client():
    ac = AsyncClient(transport=ASGITransport(app=app), base_url="http://test1/app2")
    yield ac


@pytest_asyncio.fixture(scope="function", autouse=True)
async def init_db():
    await Tortoise.init(
        db_url='sqlite://:memory:',
        modules={'models': ['app1.src.tortoise.model']},
    )
    await Tortoise.generate_schemas()
    yield
    await Tortoise._drop_databases()
