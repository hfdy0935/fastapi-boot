from contextvars import ContextVar, Token
from typing import Any, Generic, TypeVar

T = TypeVar('T')


class ContextVarManager(Generic[T]):

    def __init__(self, name: str, default: T) -> None:
        self._var: ContextVar[T] = ContextVar(name, default=default)

    def set(self, value: T) -> Token[T]:
        return self._var.set(value)

    def reset(self, token: Token[T]) -> None:
        self._var.reset(token)

    def get(self) -> T:
        return self._var.get()


usedep_context_manager = ContextVarManager[dict[str, Any] | None](
    'fastapi_boot_usedep', None
)
