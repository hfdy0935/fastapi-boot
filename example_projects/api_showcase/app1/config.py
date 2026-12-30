from typing import Final


class TortoiseConfig:
    db_url: Final[str] = 'sqlite://:memory:'
    modules: Final[list[str]] = ['app1.src.tortoise.model']
