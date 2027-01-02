from fastapi_boot import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'app1'
