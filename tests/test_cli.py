import sys

import pytest

from fastapi_boot.cli.cli import main


def test_cli_generates_project(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(
        sys,
        'argv',
        [
            'fastapi-boot',
            '--name',
            'Demo',
            '--host',
            '0.0.0.0',
            '--port',
            '9000',
            '--reload',
        ],
    )

    main()

    main_py = tmp_path / 'main.py'
    controller_py = tmp_path / 'src' / 'controller' / 'Demo.py'
    assert main_py.exists()
    assert controller_py.exists()

    main_content = main_py.read_text()
    assert "host='0.0.0.0'" in main_content
    assert 'port=9000' in main_content
    assert 'reload=True' in main_content
    assert 'DemoController' in main_content

    controller_content = controller_py.read_text()
    assert 'class DemoController' in controller_content
    assert "return 'foo'" in controller_content
    assert "return p" in controller_content


def test_cli_rejects_existing_main(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    (tmp_path / 'main.py').write_text('')
    monkeypatch.setattr(sys, 'argv', ['fastapi-boot'])

    with pytest.raises(Exception, match='File main.py already exists'):
        main()


def test_cli_rejects_existing_controller(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    controller_dir = tmp_path / 'src' / 'controller'
    controller_dir.mkdir(parents=True)
    (controller_dir / 'demo.py').write_text('')
    monkeypatch.setattr(sys, 'argv', ['fastapi-boot'])

    with pytest.raises(Exception, match='already exists'):
        main()


def test_cli_reuses_existing_controller_dir(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    (tmp_path / 'src' / 'controller').mkdir(parents=True)
    monkeypatch.setattr(sys, 'argv', ['fastapi-boot', '--name', 'ExistingDir'])

    main()

    assert (tmp_path / 'main.py').exists()
    assert (tmp_path / 'src' / 'controller' / 'ExistingDir.py').exists()
