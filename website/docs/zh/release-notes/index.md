# 发布记录

## 2026-12-30

- MCP 能力拆分为独立模块 `fastapi_boot.mcp_utils`（`from fastapi_boot.mcp_utils import MCPTool`），核心包不再依赖 `fastmcp`；同时将注解适配、端点适配与 Controller 记录绑定逻辑改为模块级函数。
- 重组示例项目：统一放到 `example_projects/`，各项目使用独立的 `main.py` 启动入口与 `src` 目录结构；测试夹具迁入 `tests/fixture/`，pytest 测试文件统一扁平放在 `tests/` 下（集成测试以 `_integration.py` 区分）。
- 扩展点餐系统示例：新增 `stats`、`recommend` 模块与跨模块 Service 引用，补充菜品订单、用户订单、订单菜品、热销排行等接口，并同步 OpenAPI 快照、mock 与接口高亮映射。
- 文档站示例页重命名与导航更新：第一个示例改为「API 用法示例 / API Showcase」，第二个改为「点餐系统 / Ordering System」。
- 文档站依赖图升级：新增 `FastAPI` 根应用与子应用挂载层级；支持节点拖拽、悬浮高亮上下游、Command/Ctrl + 滚轮缩放、画布平移、双指缩放、导出 SVG/PNG 以及节点跳转源码。
- 依赖图数据改为构建期生成：解析器移至 `website/scripts/graph/`，同步脚本输出 `graph.json`；节点定位与 App 挂载使用 `graph_map.json` 锚点配置。
- 调试面板支持多应用接口合并展示并按 App 分区，App 标题支持跳转源码；Mock 校验对齐 FastAPI 422 错误格式，补齐 `json_invalid`、必填 query 参数与路径参数校验。
- 优化请求卡片、分区标题、分组数量与工具栏样式；工具条按钮统一为图标 + 悬浮提示，所有悬浮提示统一为 `HoverHint` 样式；代码区文件路径改为普通文本色。
- 整理文档站代码结构：配置与 mock 移至 `website/data/`，样式拆分为 `website/styles/examples/*.css`。
- 修复 CI 测试缺少 `fastmcp` 的问题：测试项目依赖改为 `fastapi-boot[mcp]`；部署 workflow 在构建前显式同步示例快照。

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
