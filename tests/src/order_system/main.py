import uvicorn


if __name__ == '__main__':
    uvicorn.run('src.order_system.app:app', port=8001, reload=True)
