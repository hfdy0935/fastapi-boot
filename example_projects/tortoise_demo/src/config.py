from typing import Final


class TortoiseConfig:
    db_url: Final[str] = 'sqlite://db.sqlite3'
    modules: Final[list[str]] = ['src.model']
