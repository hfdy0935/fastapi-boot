# All API

This is the category index of every public API in `fastapi_boot`, `fastapi_boot.mcp_utils`, and `fastapi_boot.tortoise_utils`. Each API has its own page with the **signature, parameter table, return value, usage examples and notes**; quick-start flows and scenario examples live in the guide pages.

The `fastapi_boot` package root re-exports all core APIs; imports from `fastapi_boot.core` still work, but importing from the package root is recommended.

## Exports

```python
from fastapi_boot import (
    # App
    provide_app,
    # Controller
    Controller, Prefix,
    # Routing
    Get, Post, Put, Delete, Head, Patch, Trace, Options,
    Req, WebSocket as WS,   # WS is an alias of the WebSocket route decorator
    # Dependency injection
    Injectable, Bean, inject, use_dep,
    # Middleware
    use_http_middleware, use_ws_middleware,
)

# MCP tools (optional fastmcp extra)
from fastapi_boot.mcp_utils import MCPTool

# Tortoise helpers (optional tortoise-orm extra)
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete
```

> Internal modules (`core/routing.py`, `core/model.py`, `core/stores.py`, `core/DI.py`, etc.) are not part of the public API contract and may change across versions; do not depend on them directly. The same-name exports under `fastapi_boot.core` remain available for compatibility.

## App

- [provide_app](/en/api/application/provide-app): creates and assembles the `FastAPI` instance; single entry for views and MCP tools; returns `(app, mcp)`.

## Controller

- [Controller](/en/api/controller/controller): `APIRouter` subclass; decorates a class or chains on a function.
- [Prefix](/en/api/controller/prefix): isolation blocks inside a Controller, nestable at any depth.

## Routing

- [Common Parameters for Route Decorators](/en/api/routing/common-parameters): the full parameter table shared by the verb decorators.
- [Get](/en/api/routing/get) / [Post](/en/api/routing/post) / [Put](/en/api/routing/put) / [Delete](/en/api/routing/delete) / [Head](/en/api/routing/head) / [Patch](/en/api/routing/patch) / [Trace](/en/api/routing/trace) / [Options](/en/api/routing/options): fixed HTTP method decorators.
- [Req](/en/api/routing/req): generic decorator taking one or more methods via `methods`.
- [WebSocket (WS)](/en/api/routing/websocket): WebSocket route decorator.

## Dependency Injection

- [Injectable](/en/api/di/injectable): register a class singleton by type (or type + name).
- [Bean](/en/api/di/bean): register a factory return value by its annotation.
- [inject](/en/api/di/inject): fetch a bean from the container.
- [use_dep](/en/api/di/use-dep): declare a per-request dependency as a class attribute, read via `self.<name>`.

## Middleware

- [use_http_middleware](/en/api/middleware/http): layer-scoped HTTP middleware (onion model).
- [use_ws_middleware](/en/api/middleware/ws): layer-scoped WebSocket middleware.

## MCP

- [MCPTool](/en/api/mcp/mcp-tool): register an HTTP route as an MCP tool through either `endpoint` or `route` mode.

## Tortoise Helpers

Install the optional extra and initialize Tortoise first; see [Tortoise Helpers](/en/guide/tortoise).

- [Sql](/en/api/tortoise/sql): raw SQL returning `tuple[int, list[dict]]`.
- [Select](/en/api/tortoise/select): query and map rows to models by annotation.
- [Insert](/en/api/tortoise/insert): insert; returns affected rows.
- [Update](/en/api/tortoise/update): update; returns affected rows.
- [Delete](/en/api/tortoise/delete): delete; returns affected rows.

## Next steps

- Back to [Getting Started](/en/guide/) for the end-to-end flow
- [Dependency Injection](/en/guide/dependency-injection) and [Shared Dependencies](/en/guide/common-dependency) for usage scenarios
- [MCP Tools](/en/guide/mcp): expose selected Controller endpoints as MCP tools
- [Tortoise Helpers](/en/guide/tortoise): parameterized raw SQL and security practices
