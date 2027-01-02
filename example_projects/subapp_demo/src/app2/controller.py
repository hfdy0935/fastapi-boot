from fastapi_boot import Controller, Get


@Controller('/order')
class OrderController:
    @Get()
    def fn(self):
        return 'app2'
