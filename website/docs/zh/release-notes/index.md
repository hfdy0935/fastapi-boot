# 发布记录

## 2026-12-29

- 修复类视图 `use_dep` 在并发请求下的串值问题：依赖结果改为按请求上下文（ContextVar）隔离，通过 `self.<属性名>` 读取时即使跨越 `await` 也只属于当前请求；同步与异步接口、HTTP 与 MCP 调用均适用。
- 修复多段 Controller 前缀（`Controller(prefix)` 叠加嵌套 `@Prefix`）时路由前缀重复或丢失的问题。
- 修复 FastAPI 0.169 下路由级 `dependencies=[Depends(...)]` 被 `dataclasses.asdict()` 递归转换、导致挂载时报 `Items in dependencies must be Depends()...` 的问题。

## 2026-12-28

- 新增 MCP 支持（可选依赖 `fastapi-boot[mcp]`）：新增 `@MCPTool()` 装饰器，叠加在普通 Controller 的 HTTP 路由装饰器外层即可把该接口注册为 MCP 工具；支持工具名、描述、标签、超时、鉴权等 FastMCP `tool()` 参数；`provide_app` 新增 `mcp` 参数，支持传入自定义 FastMCP 实例并与原生 `@mcp.tool` 共存。
- `MCPTool` 支持类方法（含深层 `@Prefix` 嵌套）以及链式/裸装饰的顶层函数（顶层函数需加入 `provide_app(controllers=[...])`）；WebSocket 路由不会注册为工具，在非法位置使用会产生 `invalid MCP decorator usage` 警告；同一应用内多个 `MCPTool` 共享同一个 FastMCP 实例。
- `use_dep` 对齐 FastAPI 0.169，新增 `scope` 与 `max_concurrency` 参数。
- 路由装饰器与 `Controller` 对齐 FastAPI 0.169，新增 `strict_content_type`、`max_body_size`、`form_limits` 参数。
- `use_dep` 无参依赖在 MCP 侧通过 FastAPI 与 FastMCP `Depends` 双挂执行；带参依赖不双挂，退化为普通工具入参。
- 初始化发布记录页面，用于持续记录 FastAPI Boot 的版本变更。
