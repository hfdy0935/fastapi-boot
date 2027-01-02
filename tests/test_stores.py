from fastapi import FastAPI
import pytest

from fastapi_boot.core.exceptions import InjectFailException
from fastapi_boot.core.stores import (
    APPTaskParam,
    APPTaskStore,
    DepStore,
    UseDepRecordStore,
)


def test_dep_store_inject_by_type_and_name():
    store = DepStore[int | str | float]()
    store.add_dep(int, None, 1)
    store.add_dep(str, 'named', 2)

    assert store.inject_dep(int, None) == 1
    assert store.inject_dep(str, 'named') == 2

    with pytest.raises(InjectFailException, match='依赖未找到'):
        store.inject_dep(float, None)
    with pytest.raises(InjectFailException, match='依赖未找到'):
        store.inject_dep(str, 'missing')

    store.clear()
    with pytest.raises(InjectFailException):
        store.inject_dep(int, None)


def test_dep_store_duplicate_type_overwrites_with_warning():
    store = DepStore[int]()
    store.add_dep(int, None, 1)

    with pytest.warns(UserWarning, match='依赖已存在'):
        store.add_dep(int, None, 2)

    assert store.inject_dep(int, None) == 2


def test_dep_store_duplicate_named_overwrites_with_warning():
    store = DepStore[str]()
    store.add_dep(str, 'name', 'old')

    with pytest.warns(UserWarning, match='依赖已存在'):
        store.add_dep(str, 'name', 'new')

    assert store.inject_dep(str, 'name') == 'new'
    assert store.inject_dep(str, 'name') != 'old'

    store.add_dep(str, 'other', 'other')
    assert store.inject_dep(str, 'other') == 'other'


def test_use_dep_record_store_tracks_ids():
    store = UseDepRecordStore()
    first = object()
    second = object()

    assert not store.has(first)
    store.add(first)
    assert store.has(first)
    assert not store.has(second)


def test_app_task_store_add_emit_and_clear():
    store = APPTaskStore()
    params = APPTaskParam(app=FastAPI())
    calls: list[str] = []

    store.add(1, lambda _: calls.append('first'))
    store.add(1, lambda _: calls.append('second'))
    store.add(2, lambda _: calls.append('other'))

    store.emit(1, params)
    assert calls == ['first', 'second']

    store.emit(999, params)
    assert calls == ['first', 'second']

    store.clear()
    store.emit(1, params)
    assert calls == ['first', 'second']


def test_app_task_store_once_adds_only_once_globally():
    store = APPTaskStore()
    calls: list[str] = []

    store.add(1, lambda _: calls.append('once'), once=True)
    store.add(1, lambda _: calls.append('ignored'), once=True)

    first_app = FastAPI()
    store.emit(1, APPTaskParam(app=first_app))
    store.emit(1, APPTaskParam(app=first_app))
    assert calls == ['once', 'once']

    second_app = FastAPI()
    store.emit(1, APPTaskParam(app=second_app))
    assert calls == ['once', 'once', 'once']
