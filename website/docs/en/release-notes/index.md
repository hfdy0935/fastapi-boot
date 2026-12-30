# Release Notes

## 2026-12-30

- Moved MCP support into a separate `fastapi_boot.mcp_utils` module (`from fastapi_boot.mcp_utils import MCPTool`), so the core package no longer depends on `fastmcp`; also moved annotation adaptation, endpoint adaptation, and controller record binding into module-level functions.
- Reorganized example projects under `example_projects/`, each with its own `main.py` entry and `src/` layout; The test fixture moved to `tests/fixture/`, and pytest files now live flat under `tests/` (integration tests use the `_integration.py` suffix).
- Expanded the ordering system example with `stats` and `recommend` modules, cross-module Service references, and endpoints for dish orders, user orders, order dishes, and sales rankings; synced OpenAPI snapshots, mocks, and endpoint highlight mappings.
- Renamed example docs and navigation to "API Showcase" and "Ordering System".
- Upgraded the docs dependency graph with a root `FastAPI` app and mounted sub-app hierarchy; added node dragging, hover highlighting for upstream/downstream nodes, Command/Ctrl + scroll zoom, canvas panning, pinch zoom, SVG/PNG export, and source code jump.
- Moved dependency graph parsing to build time: the parser now lives in `website/scripts/graph/` and outputs `graph.json`; node locations and app mounts use `graph_map.json` anchors.
- Debug panel now combines endpoints from multiple apps with per-app sections, supports source jumps from app headers, and aligns mock validation with FastAPI 422 responses (`json_invalid`, required query params, path parameter validation).
- Polished request cards, app section headers, group counts, and toolbar styles; toolbar buttons are icon-only with hover hints, all tooltips use the shared `HoverHint` style, and the code-area filename uses normal text color.
- Reorganized docs site code: project configs and mocks moved to `website/data/`, styles split into `website/styles/examples/*.css`.
- Fixed CI tests missing `fastmcp` by changing the test dependency to `fastapi-boot[mcp]`; the deploy workflow now syncs example snapshots before building.

## 2026-12-29

- Fixed `use_dep` cross-talk between concurrent requests in class-based views: resolved values are now isolated per request context (ContextVar), so reading `self.<name>` — even after an `await` — always belongs to the current request. Applies to both sync and async endpoints, and to HTTP and MCP calls.
- Fixed duplicated or missing route prefixes when a multi-segment Controller prefix (`Controller(prefix)` combined with nested `@Prefix`) is used.
- Fixed route-level `dependencies=[Depends(...)]` being recursively converted by `dataclasses.asdict()` under FastAPI 0.169, which caused `Items in dependencies must be Depends()...` at route mounting time.

## 2026-12-28

- Added MCP support (optional `fastapi-boot[mcp]` extra): the new `@MCPTool()` decorator, stacked above the HTTP route decorator of an ordinary Controller endpoint, registers it as an MCP tool; it supports FastMCP `tool()` parameters such as name, description, tags, timeout and auth. `provide_app` gained an `mcp` parameter for passing a custom FastMCP instance and coexisting with native `@mcp.tool`.
- `MCPTool` works on class methods (including deeply nested `@Prefix` blocks) and on chained/bare top-level functions (which must be listed in `provide_app(controllers=[...])`). WebSocket routes are never registered as tools; invalid placement emits an `invalid MCP decorator usage` warning; multiple `MCPTool` decorators in one app share one FastMCP instance.
- `use_dep` is aligned with FastAPI 0.169 and gained the `scope` and `max_concurrency` parameters.
- Route decorators and `Controller` are aligned with FastAPI 0.169 and gained `strict_content_type`, `max_body_size`, and `form_limits`.
- Parameterless `use_dep` dependencies are dual-registered with FastAPI and FastMCP `Depends` and run on MCP calls; parameterized dependencies are not dual-registered and become plain tool arguments.
- Initialized the release notes page to continuously record FastAPI Boot changes.
