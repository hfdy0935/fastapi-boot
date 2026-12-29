from src.test_project.app1.config import TortoiseConfig

from tortoise.contrib.fastapi import RegisterTortoise

lifespan = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules=dict(models=TortoiseConfig.modules),
    generate_schemas=True,
)
