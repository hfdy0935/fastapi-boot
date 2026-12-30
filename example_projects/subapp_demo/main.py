import uvicorn
from fastapi import FastAPI

from src.app1.app import app as app1
from src.app2.app import app as app2

app = FastAPI()
app.mount('/app1', app1)
app.mount('/app2', app2)

if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
