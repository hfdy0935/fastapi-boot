# Release Notes

## 2026-12-28

- Added MCP support (optional `fastapi-boot[mcp]` extra): the new `@MCPTool()` decorator, stacked above the HTTP route decorator of an ordinary Controller endpoint, registers it as an MCP tool; it supports FastMCP `tool()` parameters such as name, description, tags, timeout and auth. `provide_app` gained an `mcp` parameter for passing a custom FastMCP instance and coexisting with native `@mcp.tool`.
- `MCPTool` works on class methods (including deeply nested `@Prefix` blocks) and on chained/bare top-level functions (which must be listed in `provide_app(controllers=[...])`). WebSocket routes are never registered as tools; invalid placement emits an `invalid MCP decorator usage` warning; multiple `MCPTool` decorators in one app share one FastMCP instance.
- `use_dep` is aligned with FastAPI 0.169 and gained the `scope` and `max_concurrency` parameters.
- Route decorators and `Controller` are aligned with FastAPI 0.169 and gained `strict_content_type`, `max_body_size`, and `form_limits`.
- Parameterless `use_dep` dependencies are dual-registered with FastAPI and FastMCP `Depends` and run on MCP calls; parameterized dependencies are not dual-registered and become plain tool arguments.
- Initialized the release notes page to continuously record FastAPI Boot changes.
