import subprocess
import sys
import textwrap


def test_core_works_without_fastmcp():
    code = textwrap.dedent(
        """
        import sys

        class BlockFastMCP:
            def find_spec(self, fullname, path, target=None):
                if (
                    fullname == 'fastmcp'
                    or fullname.startswith('fastmcp.')
                    or fullname == 'mcp_types'
                ):
                    raise ModuleNotFoundError(
                        f'No module named {fullname!r}', name=fullname
                    )
                return None

        sys.meta_path.insert(0, BlockFastMCP())

        from fastapi import FastAPI
        from fastapi_boot.core import Controller, Get, provide_app

        @Controller('/unit-optional')
        class OptionalController:
            @Get('/ping')
            def ping(self):
                return 'pong'

        app = provide_app(controllers=[OptionalController])
        assert isinstance(app, FastAPI)

        try:
            from fastapi_boot.mcp_utils import MCPTool
        except ModuleNotFoundError:
            pass
        else:
            raise AssertionError('mcp_utils should require fastmcp')

        try:
            from fastapi_boot.core import MCPTool
        except ImportError:
            pass
        else:
            raise AssertionError('core should not export MCPTool')

        print('ok')
        """
    )
    proc = subprocess.run(
        [sys.executable, '-c', code],
        capture_output=True,
        text=True,
    )
    assert proc.returncode == 0, proc.stderr
    assert proc.stdout.strip() == 'ok'
