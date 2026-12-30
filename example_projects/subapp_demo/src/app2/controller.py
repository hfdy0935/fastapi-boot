from fastapi_boot.core import Controller, Get


@Controller('/order')
class OrderController:
    @Get()
    def fn(self):
        return 'app2'
