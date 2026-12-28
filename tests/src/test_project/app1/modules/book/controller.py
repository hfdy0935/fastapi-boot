from fastapi_boot.core import (
    Controller,
    Get,
    Prefix,
    Post,
    Delete,
    Put,
    use_dep,
    MCPTool,
)
from src.test_project.app1.modules.book.service import BookService
from src.test_project.app1.modules.book.models import BookDTO
from src.test_project.app1.modules.book.hooks import use_path_book_name


@Controller('/book')
class BookController:
    book_service: BookService

    @Post()
    async def add_book(self, book: BookDTO):
        self.book_service.add_book(book)
        return 'ok'

    @Get('/cnt')
    async def get_book_cnt(self):
        return self.book_service.get_book_cnt()

    @MCPTool('我用来获取所有书')
    @Get('/all')
    async def get_all_books(self):
        return self.book_service.get_all_books()

    @Put()
    async def update_book(self, dto: BookDTO):
        return self.book_service.update_book(dto)

    @Prefix()
    class NeedBookNamePathParamController:
        book_service: BookService
        book_name = use_dep(use_path_book_name)

        @Delete('/{name}')
        async def delete_book(self):
            return self.book_service.delete_book(self.book_name)

        @MCPTool()
        @Get('/{name}')
        async def get_book(self):
            return self.book_service.get_book(self.book_name)


@MCPTool()
@Controller('/mcp1').get('/get')
def fn1(name: str):
    return {'code': 200, 'data': {'name': name}}
