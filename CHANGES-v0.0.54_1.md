# 分支改动完整记录（v0.0.54）

- 分支：`main`（领先 `origin/main` 1 个提交）
- 提交：`bf627e4 feat: 修复 use_dep 并发串值等问题，重构文档站与示例项目，发布 v0.0.54`
- 范围：`origin/main..HEAD`，工作区无未提交改动
- 统计：214 个文件变更（新增 155、修改 44、删除 12、重命名 3），+15917 / -3484
- 本文档包含：改动总览、核心改动说明、完整文件清单（214 项）、完整文件内容（新增/修改/重命名文件贴出最新完整内容，删除文件贴出删除前完整内容；`website/package-lock.json`、`website/pnpm-lock.yaml` 为依赖锁文件，仅贴 diff；`favicon.png` 为二进制文件不展开）

---

## 一、改动总览

| 分组 | 文件数 | 说明 |
| --- | --- | --- |
| fastapi_boot | 7 | 核心库源码、README、版本号 |
| tests | 81 | 测试用例与示例项目（test_project 重组、order_system、subapp_demo、tortoise_demo） |
| website/docs | 83 | 文档站中英文文档内容（API 参考、指南、示例页、发布记录） |
| website | 39 | 文档站组件、示例快照、样式、构建脚本与配置 |
| root | 4 | 仓库根目录 README、LICENSE、版本号 |

---

## 二、核心改动说明

### 1. 修复类视图 `use_dep` 并发串值
- 新增 `fastapi_boot/src/fastapi_boot/core/context.py`：封装 `ContextVarManager` 与全局 `usedep_context_manager`（`ContextVar`，默认 `None`）。
- `fastapi_boot/src/fastapi_boot/core/routing.py`
  - `trans_endpoint` 不再在每次请求时把 `use_dep` 结果 `setattr` 到 Controller 实例，而是存入当前请求上下文（`usedep_context_manager.set({...})`），并在 `finally` 中 `reset(token)`，避免并发请求互相覆盖实例属性。
  - 类视图注入 `__getattribute__` 代理 `getattribute_proxy`：读取 `self.<依赖名>` 时优先从当前请求上下文取值，跨 `await` 仍隔离到当前请求；同步/异步接口、HTTP 与 MCP 调用均适用。
  - 清理 `new_endpoint` 中重复的 `kwargs.get(...)` 调用。

### 2. 修复多段 Controller 前缀路由
- `resolve_class_based_view` / `resolve_endpoint` 增加 `api_router_prefix` 参数：
  - Controller 类挂载时 `PrefixRouteRecord(cls, '')`，不再把 `Controller(prefix)` 叠加进 `prefix`，避免前缀重复或丢失。
  - endpoint 路径以相对路径传给 `mount_to`，由路由器挂载时补自身前缀。
  - HTTP 中间件登记改用 `api_router_prefix + prefix + endpoint path` 的完整外部路径，保证中间件匹配正确。

### 3. 修复路由级 `dependencies=[Depends(...)]` 被破坏
- `fastapi_boot/src/fastapi_boot/core/model.py`：四处 `asdict(self)` 改为 `{f.name: getattr(self, f.name) for f in fields(self)}`（浅层取值），避免 FastAPI 0.169 下 `Depends` 对象被递归转换，挂载时报 `Items in dependencies must be Depends()...`。

### 4. Tortoise 工具修复
- `fastapi_boot/src/fastapi_boot/tortoise_utils/decorator.py`
  - `Sql` 的占位符解析（`matched_params` / `_interpolation2placeholder`）从装饰期改为首次调用时惰性执行。
  - `Select`、`Insert` 在装饰期一次性捕获 `super().__call__(func)` 返回的包装器，避免每次请求重复构造。

### 5. 版本号
- `pyproject.toml`、`fastapi_boot/pyproject.toml`：`0.0.53` → `0.0.54`。

### 6. 测试与示例项目
- `test_project` 重组：移除 `book`、`endpoint` 旧模块，按文档章节拆为 `routing/`、`di/`、`common_dependency/`、`middleware/`、`subapp/`、`mcp/`、`tortoise/`；`app1/main.py` 注册顺序与文档章节一致；`event.py` 改用 `RegisterTortoise` lifespan；`shared.py` 新增 `BaseResp`。
- 新增示例项目：`order_system`（点餐系统，user/menu/order 三模块分层 + hooks + middleware + lifespan）、`subapp_demo`（多子应用 mount）、`tortoise_demo`（Tortoise 原生 SQL）。
- 测试：新增 `test_routing.py`、`test_mcp.py`、`test_common_dependency.py`；`test_tortoise_utils.py` 重命名为 `test_tortoise.py`；`test_di.py`、`test_subapp.py`、`test_middleware.py` 适配新示例；删除 `test_endpoint.py`。

### 7. 文档站重构
- 中英文 API 参考页（`website/docs/{zh,en}/api/`）：`provide-app`、`controller`、`prefix`、`routing/*`、`di/*`、`middleware/*`、`mcp/mcp-tool`、`tortoise/*`。
- 示例页 `examples/index.mdx`、`examples/project-structure.mdx`；`guide/subapp.md`、`guide/tortoise.md` 迁移为 `.mdx`；`api/index.md` 改为总览入口；更新发布记录、新增 favicon。
- 交互组件：`ExampleBrowser.tsx`（文件树 + 代码查看 + 调试面板）、`ApiDebugPanel.tsx` + `debugPanel/*`（基于内置 OpenAPI 快照的表单/操作/表格面板）、`exampleMock/*`（纯前端模拟响应与状态）、`exampleProjects.ts`（示例配置）。
- 构建：`scripts/sync-examples.mjs` 把示例源码与 OpenAPI 快照同步到 `website/examples/`，`package.json` 的 `predev` / `prebuild` 自动执行；`rspress.config.ts` 新增示例导航与 API 侧边栏分组；`styles/examples.css`、`styles/global.css` 样式。

### 8. 仓库文档
- 新增 `LICENSE`（MIT）。
- 重写 `README.md`（英文）并新增 `README.zh-CN.md`；`fastapi_boot/README.md`、`fastapi_boot/README.zh-CN.md` 同步；版本徽章更新为 `v0.0.54`。

---

## 三、完整文件清单（214 项）

| # | 状态 | 文件 | 增/删行 |
| --- | --- | --- | --- |
| 1 | 新增 | `LICENSE` | +21 / -0 |
| 2 | 修改 | `README.md` | +113 / -115 |
| 3 | 新增 | `README.zh-CN.md` | +192 / -0 |
| 4 | 修改 | `fastapi_boot/README.md` | +111 / -111 |
| 5 | 新增 | `fastapi_boot/README.zh-CN.md` | +192 / -0 |
| 6 | 修改 | `fastapi_boot/pyproject.toml` | +1 / -1 |
| 7 | 新增 | `fastapi_boot/src/fastapi_boot/core/context.py` | +24 / -0 |
| 8 | 修改 | `fastapi_boot/src/fastapi_boot/core/model.py` | +6 / -5 |
| 9 | 修改 | `fastapi_boot/src/fastapi_boot/core/routing.py` | +51 / -22 |
| 10 | 修改 | `fastapi_boot/src/fastapi_boot/tortoise_utils/decorator.py` | +20 / -21 |
| 11 | 修改 | `pyproject.toml` | +1 / -1 |
| 12 | 修改 | `tests/conftest.py` | +1 / -1 |
| 13 | 修改 | `tests/main.py` | +1 / -1 |
| 14 | 新增 | `tests/src/order_system/app.py` | +12 / -0 |
| 15 | 新增 | `tests/src/order_system/config.py` | +6 / -0 |
| 16 | 新增 | `tests/src/order_system/main.py` | +5 / -0 |
| 17 | 新增 | `tests/src/order_system/modules/menu/controller.py` | +35 / -0 |
| 18 | 新增 | `tests/src/order_system/modules/menu/dao.py` | +30 / -0 |
| 19 | 新增 | `tests/src/order_system/modules/menu/schema.py` | +14 / -0 |
| 20 | 新增 | `tests/src/order_system/modules/menu/service.py` | +24 / -0 |
| 21 | 新增 | `tests/src/order_system/modules/order/controller.py` | +64 / -0 |
| 22 | 新增 | `tests/src/order_system/modules/order/dao.py` | +26 / -0 |
| 23 | 新增 | `tests/src/order_system/modules/order/schema.py` | +16 / -0 |
| 24 | 新增 | `tests/src/order_system/modules/order/service.py` | +50 / -0 |
| 25 | 新增 | `tests/src/order_system/modules/user/controller.py` | +35 / -0 |
| 26 | 新增 | `tests/src/order_system/modules/user/dao.py` | +20 / -0 |
| 27 | 新增 | `tests/src/order_system/modules/user/schema.py` | +12 / -0 |
| 28 | 新增 | `tests/src/order_system/modules/user/service.py` | +17 / -0 |
| 29 | 新增 | `tests/src/order_system/shared/hooks/__init__.py` | +0 / -0 |
| 30 | 新增 | `tests/src/order_system/shared/hooks/use_auth.py` | +27 / -0 |
| 31 | 新增 | `tests/src/order_system/shared/hooks/use_pagination.py` | +9 / -0 |
| 32 | 新增 | `tests/src/order_system/shared/lifespan.py` | +21 / -0 |
| 33 | 新增 | `tests/src/order_system/shared/middlewares/__init__.py` | +0 / -0 |
| 34 | 新增 | `tests/src/order_system/shared/middlewares/request_log.py` | +21 / -0 |
| 35 | 新增 | `tests/src/order_system/shared/models/__init__.py` | +5 / -0 |
| 36 | 新增 | `tests/src/order_system/shared/models/menu.py` | +11 / -0 |
| 37 | 新增 | `tests/src/order_system/shared/models/order.py` | +12 / -0 |
| 38 | 新增 | `tests/src/order_system/shared/models/user.py` | +10 / -0 |
| 39 | 新增 | `tests/src/order_system/shared/schema.py` | +10 / -0 |
| 40 | 新增 | `tests/src/subapp_demo/app1/controller.py` | +8 / -0 |
| 41 | 新增 | `tests/src/subapp_demo/app1/main.py` | +4 / -0 |
| 42 | 新增 | `tests/src/subapp_demo/app2/controller.py` | +8 / -0 |
| 43 | 新增 | `tests/src/subapp_demo/app2/main.py` | +4 / -0 |
| 44 | 新增 | `tests/src/subapp_demo/main.py` | +12 / -0 |
| 45 | 新增 | `tests/src/test_code/test_common_dependency.py` | +16 / -0 |
| 46 | 修改 | `tests/src/test_code/test_di.py` | +8 / -64 |
| 47 | 删除 | `tests/src/test_code/test_endpoint.py` | +0 / -30 |
| 48 | 新增 | `tests/src/test_code/test_mcp.py` | +36 / -0 |
| 49 | 修改 | `tests/src/test_code/test_middleware.py` | +8 / -0 |
| 50 | 新增 | `tests/src/test_code/test_routing.py` | +73 / -0 |
| 51 | 修改 | `tests/src/test_code/test_subapp.py` | +47 / -2 |
| 52 | 重命名 | `tests/src/test_code/test_tortoise_utils.py` → `tests/src/test_code/test_tortoise.py` | +32 / -1 |
| 53 | 修改 | `tests/src/test_project/app1/config.py` | +1 / -1 |
| 54 | 修改 | `tests/src/test_project/app1/main.py` | +17 / -6 |
| 55 | 删除 | `tests/src/test_project/app1/modules/book/controller.py` | +0 / -56 |
| 56 | 删除 | `tests/src/test_project/app1/modules/book/hooks.py` | +0 / -12 |
| 57 | 删除 | `tests/src/test_project/app1/modules/book/models.py` | +0 / -62 |
| 58 | 删除 | `tests/src/test_project/app1/modules/book/service.py` | +0 / -41 |
| 59 | 新增 | `tests/src/test_project/app1/modules/common_dependency/controller.py` | +19 / -0 |
| 60 | 新增 | `tests/src/test_project/app1/modules/common_dependency/hooks.py` | +14 / -0 |
| 61 | 新增 | `tests/src/test_project/app1/modules/common_dependency/service.py` | +13 / -0 |
| 62 | 新增 | `tests/src/test_project/app1/modules/di/controller.py` | +26 / -0 |
| 63 | 新增 | `tests/src/test_project/app1/modules/di/service.py` | +65 / -0 |
| 64 | 删除 | `tests/src/test_project/app1/modules/endpoint/controller.py` | +0 / -45 |
| 65 | 新增 | `tests/src/test_project/app1/modules/mcp/controller.py` | +19 / -0 |
| 66 | 新增 | `tests/src/test_project/app1/modules/mcp/fbv.py` | +21 / -0 |
| 67 | 修改 | `tests/src/test_project/app1/modules/middleware/controller.py` | +30 / -18 |
| 68 | 修改 | `tests/src/test_project/app1/modules/middleware/middleware.py` | +23 / -9 |
| 69 | 新增 | `tests/src/test_project/app1/modules/routing/cbv.py` | +65 / -0 |
| 70 | 新增 | `tests/src/test_project/app1/modules/routing/fbv.py` | +25 / -0 |
| 71 | 新增 | `tests/src/test_project/app1/modules/routing/websocket.py` | +12 / -0 |
| 72 | 修改 | `tests/src/test_project/app1/modules/subapp/controller.py` | +6 / -4 |
| 73 | 重命名 | `tests/src/test_project/app1/modules/tortoise_utils/controller.py` → `tests/src/test_project/app1/modules/tortoise/controller.py` | +21 / -5 |
| 74 | 新增 | `tests/src/test_project/app1/modules/tortoise/dao.py` | +52 / -0 |
| 75 | 重命名 | `tests/src/test_project/app1/modules/tortoise_utils/model.py` → `tests/src/test_project/app1/modules/tortoise/model.py` | +2 / -13 |
| 76 | 新增 | `tests/src/test_project/app1/modules/tortoise/service.py` | +34 / -0 |
| 77 | 删除 | `tests/src/test_project/app1/modules/tortoise_utils/dao.py` | +0 / -40 |
| 78 | 删除 | `tests/src/test_project/app1/modules/tortoise_utils/service.py` | +0 / -27 |
| 79 | 修改 | `tests/src/test_project/app2/demo/controller.py` | +6 / -4 |
| 80 | 新增 | `tests/src/test_project/app2/demo/model.py` | +21 / -0 |
| 81 | 修改 | `tests/src/test_project/app2/main.py` | +12 / -36 |
| 82 | 新增 | `tests/src/test_project/app2/mcp/tools.py` | +17 / -0 |
| 83 | 修改 | `tests/src/test_project/event.py` | +6 / -13 |
| 84 | 修改 | `tests/src/test_project/shared.py` | +16 / -0 |
| 85 | 新增 | `tests/src/tortoise_demo/main.py` | +27 / -0 |
| 86 | 新增 | `tests/src/tortoise_demo/src/__init__.py` | +1 / -0 |
| 87 | 新增 | `tests/src/tortoise_demo/src/config.py` | +6 / -0 |
| 88 | 新增 | `tests/src/tortoise_demo/src/controller.py` | +21 / -0 |
| 89 | 新增 | `tests/src/tortoise_demo/src/dao.py` | +45 / -0 |
| 90 | 新增 | `tests/src/tortoise_demo/src/model.py` | +10 / -0 |
| 91 | 新增 | `tests/src/tortoise_demo/src/schema.py` | +12 / -0 |
| 92 | 新增 | `tests/src/tortoise_demo/src/service.py` | +17 / -0 |
| 93 | 新增 | `website/components/ApiDebugPanel.tsx` | +257 / -0 |
| 94 | 新增 | `website/components/ExampleBrowser.tsx` | +686 / -0 |
| 95 | 新增 | `website/components/debugPanel/HoverHint.tsx` | +153 / -0 |
| 96 | 新增 | `website/components/debugPanel/OperationItem.tsx` | +250 / -0 |
| 97 | 新增 | `website/components/debugPanel/PanelHeader.tsx` | +63 / -0 |
| 98 | 新增 | `website/components/debugPanel/TablesBlock.tsx` | +137 / -0 |
| 99 | 新增 | `website/components/debugPanel/constants.ts` | +1 / -0 |
| 100 | 新增 | `website/components/debugPanel/icons.tsx` | +69 / -0 |
| 101 | 新增 | `website/components/debugPanel/labels.ts` | +86 / -0 |
| 102 | 新增 | `website/components/debugPanel/schema.ts` | +131 / -0 |
| 103 | 新增 | `website/components/debugPanel/types.ts` | +41 / -0 |
| 104 | 新增 | `website/components/exampleMock/app1Misc.ts` | +33 / -0 |
| 105 | 新增 | `website/components/exampleMock/app2.ts` | +16 / -0 |
| 106 | 新增 | `website/components/exampleMock/dependency.ts` | +22 / -0 |
| 107 | 新增 | `website/components/exampleMock/http.ts` | +60 / -0 |
| 108 | 新增 | `website/components/exampleMock/index.ts` | +42 / -0 |
| 109 | 新增 | `website/components/exampleMock/mcp.ts` | +22 / -0 |
| 110 | 新增 | `website/components/exampleMock/order.ts` | +447 / -0 |
| 111 | 新增 | `website/components/exampleMock/state.ts` | +16 / -0 |
| 112 | 新增 | `website/components/exampleMock/types.ts` | +37 / -0 |
| 113 | 新增 | `website/components/exampleMock/user.ts` | +48 / -0 |
| 114 | 新增 | `website/components/exampleMock/validation.ts` | +193 / -0 |
| 115 | 新增 | `website/components/exampleProjects.ts` | +312 / -0 |
| 116 | 新增 | `website/docs/en/api/application/provide-app.md` | +102 / -0 |
| 117 | 新增 | `website/docs/en/api/controller/controller.md` | +88 / -0 |
| 118 | 新增 | `website/docs/en/api/controller/prefix.md` | +101 / -0 |
| 119 | 新增 | `website/docs/en/api/di/bean.md` | +123 / -0 |
| 120 | 新增 | `website/docs/en/api/di/inject.md` | +60 / -0 |
| 121 | 新增 | `website/docs/en/api/di/injectable.md` | +105 / -0 |
| 122 | 新增 | `website/docs/en/api/di/use-dep.md` | +109 / -0 |
| 123 | 修改 | `website/docs/en/api/index.md` | +24 / -442 |
| 124 | 新增 | `website/docs/en/api/mcp/mcp-tool.md` | +177 / -0 |
| 125 | 新增 | `website/docs/en/api/middleware/http.md` | +144 / -0 |
| 126 | 新增 | `website/docs/en/api/middleware/ws.md` | +70 / -0 |
| 127 | 新增 | `website/docs/en/api/routing/common-parameters.md` | +89 / -0 |
| 128 | 新增 | `website/docs/en/api/routing/delete.md` | +76 / -0 |
| 129 | 新增 | `website/docs/en/api/routing/get.md` | +83 / -0 |
| 130 | 新增 | `website/docs/en/api/routing/head.md` | +77 / -0 |
| 131 | 新增 | `website/docs/en/api/routing/options.md` | +77 / -0 |
| 132 | 新增 | `website/docs/en/api/routing/patch.md` | +87 / -0 |
| 133 | 新增 | `website/docs/en/api/routing/post.md` | +88 / -0 |
| 134 | 新增 | `website/docs/en/api/routing/put.md` | +87 / -0 |
| 135 | 新增 | `website/docs/en/api/routing/req.md` | +85 / -0 |
| 136 | 新增 | `website/docs/en/api/routing/trace.md` | +77 / -0 |
| 137 | 新增 | `website/docs/en/api/routing/websocket.md` | +93 / -0 |
| 138 | 新增 | `website/docs/en/api/tortoise/delete.md` | +64 / -0 |
| 139 | 新增 | `website/docs/en/api/tortoise/insert.md` | +65 / -0 |
| 140 | 新增 | `website/docs/en/api/tortoise/select.md` | +85 / -0 |
| 141 | 新增 | `website/docs/en/api/tortoise/sql.md` | +108 / -0 |
| 142 | 新增 | `website/docs/en/api/tortoise/update.md` | +63 / -0 |
| 143 | 新增 | `website/docs/en/examples/index.mdx` | +19 / -0 |
| 144 | 新增 | `website/docs/en/examples/project-structure.mdx` | +23 / -0 |
| 145 | 修改 | `website/docs/en/guide/common-dependency.md` | +30 / -85 |
| 146 | 修改 | `website/docs/en/guide/dependency-injection.md` | +20 / -48 |
| 147 | 修改 | `website/docs/en/guide/index.md` | +28 / -68 |
| 148 | 修改 | `website/docs/en/guide/mcp.md` | +44 / -201 |
| 149 | 修改 | `website/docs/en/guide/middleware.md` | +6 / -32 |
| 150 | 修改 | `website/docs/en/guide/routing.md` | +44 / -127 |
| 151 | 删除 | `website/docs/en/guide/subapp.md` | +0 / -136 |
| 152 | 新增 | `website/docs/en/guide/subapp.mdx` | +99 / -0 |
| 153 | 删除 | `website/docs/en/guide/tortoise.md` | +0 / -219 |
| 154 | 新增 | `website/docs/en/guide/tortoise.mdx` | +132 / -0 |
| 155 | 修改 | `website/docs/en/index.md` | +6 / -0 |
| 156 | 修改 | `website/docs/en/release-notes/index.md` | +6 / -0 |
| 157 | 新增 | `website/docs/public/favicon.png` | 二进制 |
| 158 | 新增 | `website/docs/zh/api/application/provide-app.md` | +102 / -0 |
| 159 | 新增 | `website/docs/zh/api/controller/controller.md` | +88 / -0 |
| 160 | 新增 | `website/docs/zh/api/controller/prefix.md` | +101 / -0 |
| 161 | 新增 | `website/docs/zh/api/di/bean.md` | +123 / -0 |
| 162 | 新增 | `website/docs/zh/api/di/inject.md` | +60 / -0 |
| 163 | 新增 | `website/docs/zh/api/di/injectable.md` | +105 / -0 |
| 164 | 新增 | `website/docs/zh/api/di/use-dep.md` | +109 / -0 |
| 165 | 修改 | `website/docs/zh/api/index.md` | +24 / -442 |
| 166 | 新增 | `website/docs/zh/api/mcp/mcp-tool.md` | +177 / -0 |
| 167 | 新增 | `website/docs/zh/api/middleware/http.md` | +144 / -0 |
| 168 | 新增 | `website/docs/zh/api/middleware/ws.md` | +70 / -0 |
| 169 | 新增 | `website/docs/zh/api/routing/common-parameters.md` | +89 / -0 |
| 170 | 新增 | `website/docs/zh/api/routing/delete.md` | +76 / -0 |
| 171 | 新增 | `website/docs/zh/api/routing/get.md` | +83 / -0 |
| 172 | 新增 | `website/docs/zh/api/routing/head.md` | +77 / -0 |
| 173 | 新增 | `website/docs/zh/api/routing/options.md` | +77 / -0 |
| 174 | 新增 | `website/docs/zh/api/routing/patch.md` | +87 / -0 |
| 175 | 新增 | `website/docs/zh/api/routing/post.md` | +88 / -0 |
| 176 | 新增 | `website/docs/zh/api/routing/put.md` | +87 / -0 |
| 177 | 新增 | `website/docs/zh/api/routing/req.md` | +85 / -0 |
| 178 | 新增 | `website/docs/zh/api/routing/trace.md` | +77 / -0 |
| 179 | 新增 | `website/docs/zh/api/routing/websocket.md` | +93 / -0 |
| 180 | 新增 | `website/docs/zh/api/tortoise/delete.md` | +64 / -0 |
| 181 | 新增 | `website/docs/zh/api/tortoise/insert.md` | +65 / -0 |
| 182 | 新增 | `website/docs/zh/api/tortoise/select.md` | +84 / -0 |
| 183 | 新增 | `website/docs/zh/api/tortoise/sql.md` | +108 / -0 |
| 184 | 新增 | `website/docs/zh/api/tortoise/update.md` | +63 / -0 |
| 185 | 新增 | `website/docs/zh/examples/index.mdx` | +19 / -0 |
| 186 | 新增 | `website/docs/zh/examples/project-structure.mdx` | +23 / -0 |
| 187 | 修改 | `website/docs/zh/guide/common-dependency.md` | +30 / -84 |
| 188 | 修改 | `website/docs/zh/guide/dependency-injection.md` | +15 / -47 |
| 189 | 修改 | `website/docs/zh/guide/index.md` | +28 / -68 |
| 190 | 修改 | `website/docs/zh/guide/mcp.md` | +46 / -203 |
| 191 | 修改 | `website/docs/zh/guide/middleware.md` | +6 / -32 |
| 192 | 修改 | `website/docs/zh/guide/routing.md` | +44 / -125 |
| 193 | 删除 | `website/docs/zh/guide/subapp.md` | +0 / -136 |
| 194 | 新增 | `website/docs/zh/guide/subapp.mdx` | +99 / -0 |
| 195 | 删除 | `website/docs/zh/guide/tortoise.md` | +0 / -219 |
| 196 | 新增 | `website/docs/zh/guide/tortoise.mdx` | +132 / -0 |
| 197 | 修改 | `website/docs/zh/index.md` | +6 / -0 |
| 198 | 修改 | `website/docs/zh/release-notes/index.md` | +6 / -0 |
| 199 | 新增 | `website/examples/feature/endpoint_map.json` | +156 / -0 |
| 200 | 新增 | `website/examples/feature/files.json` | +113 / -0 |
| 201 | 新增 | `website/examples/feature/openapi/app1.json` | +1046 / -0 |
| 202 | 新增 | `website/examples/feature/openapi/app2.json` | +288 / -0 |
| 203 | 新增 | `website/examples/order/endpoint_map.json` | +54 / -0 |
| 204 | 新增 | `website/examples/order/files.json` | +109 / -0 |
| 205 | 新增 | `website/examples/order/openapi/order.json` | +941 / -0 |
| 206 | 新增 | `website/examples/subapp/files.json` | +25 / -0 |
| 207 | 新增 | `website/examples/tortoise/files.json` | +37 / -0 |
| 208 | 修改 | `website/package-lock.json` | +11 / -0 |
| 209 | 修改 | `website/package.json` | +4 / -1 |
| 210 | 修改 | `website/pnpm-lock.yaml` | +12 / -0 |
| 211 | 修改 | `website/rspress.config.ts` | +144 / -2 |
| 212 | 新增 | `website/scripts/sync-examples.mjs` | +117 / -0 |
| 213 | 新增 | `website/styles/examples.css` | +1752 / -0 |
| 214 | 修改 | `website/styles/global.css` | +98 / -0 |

---

## 四、完整文件内容

### 4.1 核心库（fastapi_boot/）

#### `fastapi_boot/README.md`

- 状态：修改，改动 +111 / -111

````markdown
<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

English | [简体中文](https://github.com/hfdy0935/fastapi-boot/blob/main/fastapi_boot/README.zh-CN.md)

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.54-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;A simple yet powerful toolkit for FastAPI, supporting CBV, dependency injection, declarative shared route dependencies, lifespan and more — built for **productivity**.

> cbv: class based view

**Features**

- 📦 **Ready out of the box, FastAPI-friendly**: compatible with FastAPI, with CLI scaffolding and incremental migration.
- 🐎 **CBV, FBV, IOC, DI and AOP**: freely nest class and function views; declare dependencies once as class attributes, no repeated dependency declarations.
- 🧰 **A rich toolbox**: routing, dependencies, middleware, lifecycle, SQL, MCP and sub-applications.
- 🎯 **Zero learning curve**: stays close to plain FastAPI, so existing capabilities keep working.

## Quick Start

### Requirements

- Python 3.11+
- FastAPI ≥ 0.169 (with Pydantic v2 and Uvicorn)

### Installation

```bash
pip install fastapi-boot
# or with uv
uv add fastapi-boot

# Optional: MCP tool support (FastMCP)
pip install "fastapi-boot[mcp]"
# Optional: Tortoise database helpers
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # all
```

### CLI Scaffolding

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

Generated project structure:

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

Run `python main.py` to start the server.

### Main Features Example

```py
import uvicorn
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    MCPTool,
    Post,
    provide_app,
)


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return {'id': user_id, 'name': 'fastapi-boot'}


@Controller('/user')
class UserController:
    service: UserService

    @MCPTool(description='Get user info')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


app = provide_app(controllers=[UserController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

### Comparison with Plain FastAPI

The same endpoints implemented with plain FastAPI:

```py
import uvicorn
from fastapi import APIRouter, FastAPI


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


app = FastAPI()
mcp = app.mcp()

user_router = APIRouter(prefix='/user')


@mcp.tool(description='Get user info')
@user_router.get('/{user_id}')
async def get_user(user_id: int):
    return get_user_data(user_id)


@user_router.post('/me')
async def me():
    return {'current_user': get_user_data(0)}


app.include_router(user_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

- **Route organization**: fastapi-boot groups endpoints in a `@Controller` class with `@Get`/`@Post` methods; plain FastAPI mounts standalone functions on an `APIRouter`.
- **Dependency injection**: fastapi-boot registers the Service with `@Injectable` and declares `service: UserService` once on the class, shared by all endpoints; plain FastAPI calls a plain function directly (as projects grow, you manage instances yourself or declare `Depends` on each endpoint).
- **App assembly**: fastapi-boot registers controllers via `provide_app(controllers=[...])`; plain FastAPI creates `FastAPI()` and calls `include_router` manually.
- **MCP tool**: fastapi-boot just stacks `@MCPTool()` on the route; plain FastAPI has to create the MCP server with `app.mcp()` first, then stack the `mcp.tool()` decorator on the route.

### Tortoise Helpers

```py
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## Documentation

- Online docs: [English](https://hfdy0935.github.io/fastapi-boot/en/) · [中文](https://hfdy0935.github.io/fastapi-boot/)
- Examples: [Feature examples](https://hfdy0935.github.io/fastapi-boot/en/examples/) · [Project structure (ordering system)](https://hfdy0935.github.io/fastapi-boot/en/examples/project-structure)
- All API: [English](https://hfdy0935.github.io/fastapi-boot/en/api/) · [中文](https://hfdy0935.github.io/fastapi-boot/api/)
- Release notes: [Release Notes](https://hfdy0935.github.io/fastapi-boot/en/release-notes/)
- Feedback: [GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI: [fastapi-boot](https://pypi.org/project/fastapi-boot/)

## Contributing

Issues and PRs are welcome. For local development:

```bash
uv sync                    # install dependencies
cd tests && uv run pytest  # run tests
cd website && npm run dev  # preview docs locally
```

If you find this project useful, please consider giving it a [Star](https://github.com/hfdy0935/fastapi-boot).

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
````

#### `fastapi_boot/README.zh-CN.md`

- 状态：新增，改动 +192 / -0

````markdown
<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

[English](https://github.com/hfdy0935/fastapi-boot/blob/main/fastapi_boot/README.md) | 简体中文

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.54-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;简单易用、功能强大的FastAPI工具库，支持CBV、依赖注入、声明式公共路由依赖和生命周期等写法，为**提高效率**而生。

> cbv: class based view

**特点**

- 📦 **开箱即用，FastAPI 友好**：兼容 FastAPI，支持 CLI 初始化与渐进式迁移。
- 🐎 **CBV、FBV、IOC、DI、AOP**：类视图/函数视图自由嵌套，类属性声明注入，告别重复依赖声明。
- 🧰 **一大堆好用的工具**：路由、依赖、中间件、生命周期、SQL、MCP、子应用挂载。
- 🎯 **零学习成本**：写法贴近原生 FastAPI，原有能力直接可用。

## 快速开始

### 环境要求

- Python 3.11+
- FastAPI ≥ 0.169（含 Pydantic v2、Uvicorn）

### 安装

```bash
pip install fastapi-boot
# 或者使用 uv
uv add fastapi-boot

# 可选：MCP 工具能力（FastMCP）
pip install "fastapi-boot[mcp]"
# 可选：Tortoise 数据库工具
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
```

### CLI 初始化

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

生成的项目结构：

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

运行 `python main.py` 启动服务。

### 主要功能示例

```py
import uvicorn
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    MCPTool,
    Post,
    provide_app,
)


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return {'id': user_id, 'name': 'fastapi-boot'}


@Controller('/user')
class UserController:
    service: UserService

    @MCPTool(description='获取用户信息')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


app = provide_app(controllers=[UserController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

### 与原生 FastAPI 对比

同样实现这些接口，用原生 FastAPI 需要：

```py
import uvicorn
from fastapi import APIRouter, FastAPI


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


app = FastAPI()
mcp = app.mcp()

user_router = APIRouter(prefix='/user')


@mcp.tool(description='获取用户信息')
@user_router.get('/{user_id}')
async def get_user(user_id: int):
    return get_user_data(user_id)


@user_router.post('/me')
async def me():
    return {'current_user': get_user_data(0)}


app.include_router(user_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

- **路由组织**：fastapi-boot 用 `@Controller` 类集中管理接口（`@Get`/`@Post` 装饰方法）；原生 FastAPI 用 `APIRouter` 挂载独立函数。
- **依赖注入**：fastapi-boot 通过 `@Injectable` 注册 Service，类属性 `service: UserService` 声明一次所有接口共享；原生 FastAPI 直接调用普通函数（业务复杂后需自行管理实例或用 `Depends` 逐个声明）。
- **应用组装**：fastapi-boot 由 `provide_app(controllers=[...])` 统一注册控制器；原生 FastAPI 需要手动创建 `FastAPI` 并 `include_router`。
- **MCP 工具**：fastapi-boot 只需在路由上叠加 `@MCPTool()`；原生 FastAPI 需先通过 `app.mcp()` 创建 MCP 实例，再在路由上叠加 `mcp.tool()` 装饰器。

### Tortoise 工具

```py
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## 文档

- 在线文档：[中文](https://hfdy0935.github.io/fastapi-boot/) · [English](https://hfdy0935.github.io/fastapi-boot/en/)
- 示例项目：[功能示例](https://hfdy0935.github.io/fastapi-boot/examples/) · [项目组织（点餐系统）](https://hfdy0935.github.io/fastapi-boot/examples/project-structure)
- 所有 API：[中文](https://hfdy0935.github.io/fastapi-boot/api/) · [English](https://hfdy0935.github.io/fastapi-boot/en/api/)
- 更新记录：[Release Notes](https://hfdy0935.github.io/fastapi-boot/release-notes/)
- 问题反馈：[GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI：[fastapi-boot](https://pypi.org/project/fastapi-boot/)

## 参与贡献

欢迎提交 Issue 和 PR。本地开发：

```bash
uv sync                    # 安装依赖
cd tests && uv run pytest  # 运行测试
cd website && npm run dev  # 本地预览文档站
```

如果觉得这个项目对你有帮助，欢迎点个 [Star](https://github.com/hfdy0935/fastapi-boot) 支持一下。

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
````

#### `fastapi_boot/pyproject.toml`

- 状态：修改，改动 +1 / -1

```toml
[project]
name = "fastapi-boot"
version = "0.0.54"
description = "FastAPI tools"
readme = "README.md"
authors = [{ name = "hfdy", email = "hfdy09354121794@gmail.com" }]
requires-python = ">=3.11"
dependencies = ["fastapi>=0.169.1", "pydantic>=2.14.4", "uvicorn>=0.58.0"]


[build-system]
requires = ["uv_build>=0.14.0,<0.15.0"]
build-backend = "uv_build"

[project.scripts]
fastapi-boot = "fastapi_boot.cli.cli:main"

[project.optional-dependencies]
db = ["tortoise-orm>=1.2.0,<2"]
db-mysql = ["aiomysql>=0.3.2", "tortoise-orm>=1.2.0,<2"]
db-postgresql = ["asyncpg>=0.32.0", "tortoise-orm>=1.2.0,<2"]
db-all = ["aiomysql>=0.3.2", "asyncpg>=0.32.0", "tortoise-orm>=1.2.0,<2"]
mcp = ["fastmcp>=4.2.11"]

[project.urls]
Homepage = "https://github.com/hfdy0935/fastapi-boot"
Repository = "https://github.com/hfdy0935/fastapi-boot"
```

#### `fastapi_boot/src/fastapi_boot/core/context.py`

- 状态：新增，改动 +24 / -0

```python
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
```

#### `fastapi_boot/src/fastapi_boot/core/model.py`

- 状态：修改，改动 +6 / -5

```python
from collections.abc import Callable, Coroutine, Sequence
from dataclasses import dataclass, field, fields
from enum import Enum
from functools import wraps
from http import HTTPMethod
from typing import Any, Generic, Literal, Self, TypeVar

from fastapi import APIRouter, FastAPI, Response, Request, WebSocket
from fastapi.datastructures import Default, DefaultPlaceholder
from fastapi.params import Depends
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from fastapi.types import IncEx
from fastapi.utils import generate_unique_id
from starlette.routing import BaseRoute

T = TypeVar('T')
HttpStrMethod = Literal[
    'GET',
    'POST',
    'PUT',
    'DELETE',
    'CONNECT',
    'HEAD',
    'OPTIONS',
    'TRACE',
    'PATCH',
]
LowerHttpMethod = [m.value.lower() for m in list(HTTPMethod)]


# -------------------------------------------------- request params -------------------------------------------------- #


@dataclass
class SpecificHttpRouteItemWithoutEndpointAndMethods:
    """specific http params without endpoint and methods"""

    path: str = ''
    response_model: Any = None
    status_code: int | None = None
    tags: list[str | Enum] | None = field(default_factory=list)
    dependencies: Sequence[Any] | None = None
    summary: str | None = None
    description: str | None = None
    response_description: str = 'Successful Response'
    responses: dict[int | str, dict[str, Any]] | None = None
    deprecated: bool | None = None
    operation_id: str | None = None
    response_model_include: IncEx | None = None
    response_model_exclude: IncEx | None = None
    response_model_by_alias: bool = True
    response_model_exclude_unset: bool = False
    response_model_exclude_defaults: bool = False
    response_model_exclude_none: bool = False
    include_in_schema: bool = True
    response_class: type[Response] | Any = field(
        default_factory=lambda: Default(JSONResponse)
    )
    name: str | None = None
    callbacks: list[BaseRoute] | None = None
    openapi_extra: dict[str, Any] | None = None
    generate_unique_id_function: Any = field(
        default_factory=lambda: Default(generate_unique_id)
    )
    strict_content_type: bool | DefaultPlaceholder = field(
        default_factory=lambda: Default(True)
    )
    max_body_size: int | None = None
    form_limits: Any = None

    @property
    def dict(self: 'SpecificHttpRouteItemWithoutEndpointAndMethods'):
        return {f.name: getattr(self, f.name) for f in fields(self)}


@dataclass
class BaseHttpRouteItemWithoutEndpoint(SpecificHttpRouteItemWithoutEndpointAndMethods):
    """Req params without endpoint"""

    methods: set[HTTPMethod | HttpStrMethod] | list[HTTPMethod | HttpStrMethod] = field(
        default_factory=lambda: ['GET']
    )


@dataclass
class BaseHttpRouteItem:
    """req params"""

    endpoint: Callable
    path: str = ''
    response_model: Any = None
    status_code: int | None = None
    tags: list[str | Enum] | None = field(default_factory=list)
    dependencies: Sequence[Any] | None = None
    summary: str | None = None
    description: str | None = None
    response_description: str = 'Successful Response'
    responses: dict[int | str, dict[str, Any]] | None = None
    deprecated: bool | None = None
    methods: set[str] | list[str] = field(default_factory=lambda: ['GET'])
    operation_id: str | None = None
    response_model_include: IncEx | None = None
    response_model_exclude: IncEx | None = None
    response_model_by_alias: bool = True
    response_model_exclude_unset: bool = False
    response_model_exclude_defaults: bool = False
    response_model_exclude_none: bool = False
    include_in_schema: bool = True
    response_class: type[Response] | Any = field(
        default_factory=lambda: Default(JSONResponse)
    )
    name: str | None = None
    route_class_override: type[APIRoute] | None = None
    callbacks: list[BaseRoute] | None = None
    openapi_extra: dict[str, Any] | None = None
    generate_unique_id_function: Callable[[APIRoute], str] = field(
        default_factory=lambda: Default(generate_unique_id)
    )
    strict_content_type: bool | DefaultPlaceholder = field(
        default_factory=lambda: Default(True)
    )
    max_body_size: int | None = None
    form_limits: Any = None

    def format_methods(self):
        self.methods = [
            m.value if isinstance(m, HTTPMethod) else m.upper() for m in self.methods
        ]
        return self

    def replace_endpoint(self, endpoint: Callable):
        self.endpoint = endpoint
        return self

    def replace_path(self, path: str):
        self.path = path
        return self

    def mount_to(self, anchor: APIRouter | FastAPI):
        target = anchor.router if isinstance(anchor, FastAPI) else anchor
        params_dict = {f.name: getattr(self, f.name) for f in fields(self)}
        for method in self.methods:
            target.add_api_route(**{**params_dict, 'methods': [method]})


@dataclass
class WebSocketRouteItemWithoutEndpoint:
    """websocket params without endpoint"""

    path: str = ""
    name: str | None = None
    dependencies: Sequence[Depends] | None = None

    @property
    def dict(self):
        return {f.name: getattr(self, f.name) for f in fields(self)}


@dataclass
class WebSocketRouteItem:

    endpoint: Callable
    path: str
    name: str | None = None
    dependencies: Sequence[Depends] | None = None

    def replace_endpoint(self, endpoint: Callable):
        self.endpoint = endpoint
        return self

    def replace_path(self, path: str):
        self.path = path
        return self

    def mount_to(self, anchor: APIRouter | FastAPI):
        params_dict = {f.name: getattr(self, f.name) for f in fields(self)}
        anchor.add_api_websocket_route(**params_dict)


# --------------------------------------------------- route record -------------------------------------------------- #
@dataclass
class EndpointRouteRecord:
    record: BaseHttpRouteItem | WebSocketRouteItem
    category: Literal[
        'ClassControllerNormalEndpoint',
        'TopLevelEndpoint',
        'ClassControllerSingleEndpoint',
        'WebSocket',
    ] = 'ClassControllerNormalEndpoint'
    is_mcp_tool: bool = False
    mcp_tool_params: dict = field(default_factory=dict)


@dataclass
class PrefixRouteRecord(Generic[T]):
    """prefix

    Args:
        cls (type): class decorated by Prefix
        prefix (str): prefix path
    """

    cls: type[T]
    prefix: str = ""


# ---------------------------------------------------- record ---------------------------------------------------- #
@dataclass
class UseMiddlewareRecord:
    """use_middleware record in controller"""

    # url+请求方法，用来定位要拦截的请求
    http_urls_methods: list[tuple[str, str]] = field(default_factory=list)
    http_dispatches: list[
        Callable[[Request, Callable[[Request], Coroutine[Any, Any, Response]]], Any]
    ] = field(default_factory=list)
    ws_dispatches: list[
        Callable[[WebSocket, Callable[[WebSocket], Coroutine[Any, Any, None]]], None]
    ] = field(default_factory=list)
    ws_only_message: bool = False

    def add_http_middleware(self, app: FastAPI):
        """add midleware to app"""

        async def wrapper(
            request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Any]]
        ):
            # exclude root_path
            scope_path = request.scope.get('path', '').replace(
                request.scope.get('root_path', ''), ''
            )
            if (scope_path, request.method) in self.http_urls_methods:
                for func in self.http_dispatches:
                    # "call_next" default param ==> save call_next of each loop to avoid "maximum recursion depth exceeded".
                    # "func" default params ==> save "func" of each loop to avoid repeatation of last func.

                    async def temp1(request, call_next=call_next, func=func):
                        async def temp2(request):
                            return await call_next(request)

                        return await func(request, temp2)

                    call_next = temp1
            # if no matched middleware, just call original call_next, else call the accural call_next.
            return await call_next(request)

        app.middleware('http')(wrapper)

    def add_ws_middleware(self, websocket: WebSocket):
        if not self.ws_dispatches:
            return

        def wrapper1(target: Callable):
            """target: method need to be replace"""

            async def wrapper2(*args, **kwargs):
                nonlocal target
                call_next = target
                for func in self.ws_dispatches:
                    # partial param websocket as placeholder

                    async def temp1(
                        websocket=websocket, call_next=call_next, func=func
                    ):
                        async def temp2(websocket=websocket):
                            return await call_next(*args, **kwargs)

                        not_message = (args[0] or {}).get(
                            'type', ''
                        ) != 'websocket.send'
                        return (
                            await temp2()
                            if (not_message and self.ws_only_message)
                            else await func(websocket, temp2)
                        )

                    call_next = temp1  # type: ignore
                return await call_next()

            return wrapper2

        websocket.send = wraps(websocket.send)(wrapper1(websocket.send))

    def __add__(self, other: Self) -> Self:
        """merge other http_dispatches"""
        self.http_dispatches.extend(other.http_dispatches)
        return self


# ----------------------------------------------------- exception ---------------------------------------------------- #
class InjectFailException(Exception):
    """inject fail"""
```

#### `fastapi_boot/src/fastapi_boot/core/routing.py`

- 状态：修改，改动 +51 / -22

````python
from collections.abc import Callable, Sequence
from enum import Enum
from functools import reduce, wraps
from inspect import Parameter, iscoroutinefunction, signature
import inspect
from typing import Annotated, Any, TypeVar, cast

from fastapi import APIRouter, Response, params, WebSocket as FastAPIWebSocket
from fastapi.datastructures import Default, DefaultPlaceholder
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from fastapi.utils import generate_unique_id
from starlette.routing import BaseRoute
from starlette.types import ASGIApp, Lifespan

from fastapi_boot.core.DI import create_injectable_instance

from .const import (
    PropNameConstant,
    UseMiddlewareReturnValuePlaceholder,
    app_task_store,
    use_dep_record_store,
)
from .model import (
    BaseHttpRouteItem,
    BaseHttpRouteItemWithoutEndpoint,
    EndpointRouteRecord,
    LowerHttpMethod,
    PrefixRouteRecord,
    UseMiddlewareRecord,
    WebSocketRouteItem,
    WebSocketRouteItemWithoutEndpoint,
    SpecificHttpRouteItemWithoutEndpointAndMethods as SM,
)
from .mcp import MCPTool
from .context import usedep_context_manager
from .utils import UseDepParamNameTransformer, parse_class_var_to_inject

T = TypeVar('T', bound=Callable)
RouterCls = TypeVar('RouterCls')

# ---------------------------------------------------- Controller ---------------------------------------------------- #


def get_use_result(cls: type[RouterCls]):
    """收集 Controller 类上的 use_dep 依赖与 use_*_middleware 中间件记录。

    :param cls: Controller 类
    :return: (依赖名到(类型注解, 依赖值)的字典, 中间件记录列表)
    """
    use_dep_dict = {}
    cls_anno: dict = cls.__dict__.get('__annotations__', {})
    use_middleware_records: list[UseMiddlewareRecord] = []
    for k, v in vars(cls).items():
        if use_dep_record_store.has(v):
            dep_return_type = inspect.get_annotations(
                cast(params.Depends, v).dependency or (lambda: ...)
            ).get('return', Any)
            use_dep_dict[k] = (cls_anno.get(k) or dep_return_type, v)
        elif (
            isinstance(v, UseMiddlewareReturnValuePlaceholder)
            and (attr := getattr(v, PropNameConstant.USE_MIDDLEWARE))
            and isinstance(attr, UseMiddlewareRecord)
        ):
            use_middleware_records.append(attr)
    return use_dep_dict, use_middleware_records


def trans_endpoint(
    instance: Any,
    endpoint: Callable,
    use_dep_dict: dict,
    use_middleware_records: list[UseMiddlewareRecord],
):
    """包装 endpoint：注入 use_dep 依赖、替换 self，并给 WebSocket 挂中间件。

    :param instance: Controller 实例
    :param endpoint: 原始视图函数
    :param use_dep_dict: use_dep 依赖配置
    :param use_middleware_records: 中间件记录
    :return: 包装后的异步 endpoint
    """
    params: list[Parameter] = list(signature(endpoint).parameters.values())
    has_self = params[0].name == 'self' if params else False
    if has_self:
        params.pop(0)

    # add use_dep's deps
    for k, v in use_dep_dict.items():
        params.append(
            Parameter(
                name=UseDepParamNameTransformer.encode(k),
                kind=Parameter.KEYWORD_ONLY,
                # Depends 放 Annotated 且不给默认值：HTTP 照常注入，MCP 侧为必填参数
                annotation=Annotated[v[0], v[1]],
            )
        )

    # replace endpoint
    @wraps(endpoint)
    async def new_endpoint(*args, **kwargs):
        # 请求上下文保存usedep依赖
        token = usedep_context_manager.set(
            {
                k: kwargs.pop(UseDepParamNameTransformer.encode(k))
                for k in use_dep_dict.keys()
            }
        )
        for v in kwargs.values():
            if isinstance(v, FastAPIWebSocket):
                for record in use_middleware_records:
                    record.add_ws_middleware(v)
        new_args = (instance, *args) if has_self else args
        try:
            if iscoroutinefunction(endpoint):
                return await endpoint(*new_args, **kwargs)
            return endpoint(*new_args, **kwargs)
        finally:
            usedep_context_manager.reset(token)

    setattr(
        new_endpoint,
        '__signature__',
        signature(new_endpoint).replace(parameters=params),
    )
    return new_endpoint


def resolve_endpoint(
    anchor: APIRouter,
    api_route: EndpointRouteRecord,
    instance: Any,
    use_deps_dict: dict,
    prefix: str,
    use_middleware_records: list[UseMiddlewareRecord],
    api_router_prefix: str,
):
    """处理单个 endpoint：拼接挂载路径、记录 HTTP 中间件并挂载到目标路由器。

    :param anchor: 路由挂载的目标路由器（Controller 实例，自身带 prefix）
    :param api_route: endpoint 路由记录
    :param instance: Controller 实例
    :param use_deps_dict: use_dep 依赖配置
    :param prefix: 各层 @Prefix 累积的路径前缀，不含 Controller 自身前缀；
        与 endpoint 路径拼接后作为相对路径传给 mount_to，由 anchor 在挂载时补自身 prefix
    :param use_middleware_records: 中间件记录
    :param api_router_prefix: Controller 路由器自身前缀；中间件按请求的完整外部路径
        匹配，需要用它与 prefix 拼出完整路径
    """
    path_in_controller = prefix + api_route.record.path
    path_with_controller = api_router_prefix + path_in_controller
    if isinstance(api_route.record, BaseHttpRouteItem):
        urls_methods = [
            (path_with_controller, method.upper())
            for method in api_route.record.methods
        ]
        for r in use_middleware_records:
            r.http_urls_methods.extend(urls_methods)
    new_endpoint = trans_endpoint(
        instance, api_route.record.endpoint, use_deps_dict, use_middleware_records
    )
    api_route.record.replace_endpoint(new_endpoint).replace_path(
        path_in_controller
    ).mount_to(anchor)


def resolve_class_based_view(
    anchor: APIRouter,
    route_record: PrefixRouteRecord[RouterCls],
    prefix: str,
    controller_id: int,
    api_router_prefix: str,
):
    """解析 Controller 类（含嵌套 @Prefix），挂载路由并记录 HTTP 中间件任务。

    :param anchor: 路由挂载的目标路由器（Controller 实例，自身带 prefix）
    :param route_record: Controller 或 Prefix 块的路由记录
    :param prefix: 上层各层 @Prefix 累积的路径前缀，不含 Controller 自身前缀
    :param controller_id: 控制器类 id，作为 app_task_store 的任务键
    :param api_router_prefix: Controller 路由器自身前缀，透传给 resolve_endpoint
        用于中间件匹配完整外部路径
    :return: 类及嵌套 Prefix 中的 EndpointRouteRecord（已完成 self 替换与依赖注入包装）
    """
    cls: type[RouterCls] = route_record.cls
    use_deps_dict, use_middleware_records = get_use_result(cls)
    instance: RouterCls = create_injectable_instance(
        cls, parse_class_var_to_inject(cls)
    )
    new_prefix = prefix + route_record.prefix
    route_records: list[EndpointRouteRecord] = []

    for v in vars(cls).values():
        if hasattr(v, PropNameConstant.CONTROLLER_ROUTE_RECORD) and (
            attr := getattr(v, PropNameConstant.CONTROLLER_ROUTE_RECORD)
        ):
            if isinstance(attr, EndpointRouteRecord):
                resolve_endpoint(
                    anchor,
                    attr,
                    instance,
                    use_deps_dict,
                    new_prefix,
                    use_middleware_records,
                    api_router_prefix,
                )
                route_records.append(attr)
            elif isinstance(attr, PrefixRouteRecord):
                sub_endpoint_records = resolve_class_based_view(
                    anchor, attr, new_prefix, controller_id, api_router_prefix
                )
                route_records.extend(sub_endpoint_records)
    # add http middleware
    if use_middleware_records:
        app_task_store.add(
            controller_id,
            lambda param: reduce(
                lambda a, b: a + b, use_middleware_records
            ).add_http_middleware(param.app),
        )

    # endpoint中用self.xxx取usedep变量时的代理方法
    def getattribute_proxy(self: RouterCls, name: str, /):
        default = object.__getattribute__(self, name)
        if name in use_deps_dict.keys():
            store = usedep_context_manager.get()
            if store is not None:
                return store.get(name, default)
        return default

    if use_deps_dict:
        setattr(cls, '__getattribute__', getattribute_proxy)

    return route_records


class Controller(APIRouter):
    def __init__(
        self,
        prefix: str = '',
        *,
        tags: list[str | Enum] | None = None,
        dependencies: Sequence[params.Depends] | None = None,
        default_response_class: type[Response] = Default(JSONResponse),
        responses: dict[int | str, dict[str, Any]] | None = None,
        callbacks: list[BaseRoute] | None = None,
        routes: list[BaseRoute] | None = None,
        redirect_slashes: bool = True,
        default: ASGIApp | None = None,
        dependency_overrides_provider: Any | None = None,
        route_class: type[APIRoute] = APIRoute,
        on_startup: Sequence[Callable[[], Any]] | None = None,
        on_shutdown: Sequence[Callable[[], Any]] | None = None,
        lifespan: Lifespan[Any] | None = None,
        deprecated: bool | None = None,
        include_in_schema: bool = True,
        generate_unique_id_function: Callable[[APIRoute], str] = Default(
            generate_unique_id
        ),
        strict_content_type: bool | DefaultPlaceholder = Default(True),
        max_body_size: int | None = None,
        form_limits: Any = None,
    ):
        super().__init__(
            prefix=prefix,
            tags=tags,
            dependencies=dependencies,
            default_response_class=default_response_class,
            responses=responses,
            callbacks=callbacks,
            routes=routes,
            redirect_slashes=redirect_slashes,
            default=default,
            dependency_overrides_provider=dependency_overrides_provider,
            route_class=route_class,
            on_startup=on_startup,
            on_shutdown=on_shutdown,
            lifespan=lifespan,
            deprecated=deprecated,
            include_in_schema=include_in_schema,
            generate_unique_id_function=generate_unique_id_function,
            strict_content_type=cast(bool, strict_content_type),
            max_body_size=max_body_size,
            form_limits=form_limits,
        )

    def __call__(self, cls: type[RouterCls]) -> type[RouterCls]:
        controller_id = id(cls)
        route_records = resolve_class_based_view(
            self, PrefixRouteRecord(cls, ''), '', controller_id, self.prefix
        )
        app_task_store.add(controller_id, lambda param: param.app.include_router(self))
        MCPTool.bind_from_controller_records(controller_id, route_records)
        return cls

    def __getattribute__(self, k: str):
        attr = super().__getattribute__(k)
        if k in [*LowerHttpMethod, 'api_route', 'websocket', 'websocket_route']:

            def decorator(*args, **kwds):
                def wrapper(endpoint):
                    # @Controller(...).websocket(...)  @Controller(...).websocket_route(...)
                    if k in ['websocket', 'websocket_route']:
                        r = EndpointRouteRecord(
                            record=WebSocketRouteItem(endpoint, *args, **kwds),
                            category='WebSocket',
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    elif k == 'api_route':
                        r = EndpointRouteRecord(
                            record=BaseHttpRouteItem(endpoint, *args, **kwds),
                            category='ClassControllerSingleEndpoint',
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    else:
                        r = EndpointRouteRecord(
                            record=BaseHttpRouteItem(
                                endpoint, methods=[k], *args, **kwds
                            ),
                            category='ClassControllerSingleEndpoint',
                        )
                        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, r)
                        r.record.mount_to(self)
                    app_task_store.add(
                        id(endpoint), lambda param: param.app.include_router(self)
                    )
                    return endpoint

                return wrapper

            return decorator
        return attr


# ------------------------------------------------------Request Mapping ----------------------------------------------------- #


class Req(BaseHttpRouteItemWithoutEndpoint):
    def __call__(self, endpoint: T) -> T:
        is_top_level_endpoint = len(endpoint.__qualname__.split('.')) == 1
        route_record = EndpointRouteRecord(
            record=BaseHttpRouteItem(endpoint=endpoint, **self.dict).format_methods(),
            category=(
                'TopLevelEndpoint'
                if is_top_level_endpoint
                else 'ClassControllerNormalEndpoint'
            ),
        )
        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, route_record)
        if is_top_level_endpoint:
            app_task_store.add(
                id(endpoint), lambda param: route_record.record.mount_to(param.app)
            )

        return endpoint


class Get(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict)(endpoint)


class Post(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['POST'])(endpoint)


class Put(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['PUT'])(endpoint)


class Delete(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['DELETE'])(endpoint)


class Head(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['HEAD'])(endpoint)


class Patch(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['PATCH'])(endpoint)


class Trace(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['TRACE'])(endpoint)


class Options(SM):
    def __call__(self, endpoint: T) -> T:
        return Req(**self.dict, methods=['OPTIONS'])(endpoint)


class WebSocket(WebSocketRouteItemWithoutEndpoint):
    def __call__(self, endpoint: T) -> T:
        is_top_level_endpoint = len(endpoint.__qualname__.split('.')) == 1
        route_record = EndpointRouteRecord(
            record=WebSocketRouteItem(endpoint=endpoint, **self.dict),
            category='WebSocket',
        )
        setattr(endpoint, PropNameConstant.CONTROLLER_ROUTE_RECORD, route_record)
        if is_top_level_endpoint:
            app_task_store.add(
                id(endpoint), lambda param: route_record.record.mount_to(param.app)
            )
        return endpoint


# ------------------------------------------------------ Prefix ------------------------------------------------------ #
C = TypeVar('C')


def Prefix(prefix: str = ""):
    """Controller中的隔离块
    >>> Example
    ```python
    def f1(p: str = Query()):
        return 'f1'
    def f2(q: int = Query()):
        return 'f2'

    @Controller()
    class UserController:
        p = use_dep(f1)

        @Prefix()
        class Foo:
            q = use_dep(f2)
            @Get()
            def get_user(self): # only need the query param 'q'
                return self.q
    ```
    """

    def wrapper(cls: type[C]) -> type[C]:
        prefix_route_record = PrefixRouteRecord(cls=cls, prefix=prefix)
        setattr(cls, PropNameConstant.CONTROLLER_ROUTE_RECORD, prefix_route_record)
        return cls

    return wrapper
````

#### `fastapi_boot/src/fastapi_boot/tortoise_utils/decorator.py`

- 状态：修改，改动 +20 / -21

````python
from collections.abc import Callable, Coroutine, Iterable
from functools import wraps
from inspect import signature
import inspect
import re
from string import Formatter
from typing import Any, ParamSpec, TypeVar, cast, get_args, get_origin, overload
from warnings import warn
from pydantic import BaseModel
from tortoise import Model, Tortoise
from tortoise.backends.sqlite.client import SqliteClient
from tortoise.backends.mysql.client import MySQLClient
from tortoise.backends.asyncpg.client import AsyncpgDBClient


def get_func_params_dict(func: Callable, *args, **kwds):
    """

    Args:
        func (Callable)

    Returns:
        _type_: dict
    """
    res = {}
    for i, (k, v) in enumerate(signature(func).parameters.items()):
        if len(args) > i:
            res[k] = args[i]
        elif v.default != inspect._empty:
            res[k] = v.default
        else:
            res[k] = kwds.get(k)
    return res


def set_func_signature(func: Callable, names: Iterable[str]) -> None:
    """提前把`names`声明为函数的参数，使`get_func_params_dict`能取到这些值"""
    func.__signature__ = inspect.Signature(  # type: ignore[attr-defined]
        [inspect.Parameter(k, inspect.Parameter.POSITIONAL_OR_KEYWORD) for k in names]
    )


PM = TypeVar('PM', bound=BaseModel)
TM = TypeVar('TM', bound=Model)
P = ParamSpec('P')
formatter = Formatter()


class Sql:
    """执行原生sql语句

    1. 支持**装饰器**和**直接异步调用**两种写法
    2. 返回值类型注解**可省略**，固定返回元组: (rows: `int`, result: `list[dict]`)

    >>> Example
    ```python
    from fastapi_boot.tortoise_utils import Sql

    @Sql('select * from user where id={id}')
    async def get_user_by_id(id: str) -> tuple[int, list[dict]]:...

    class Bar:
        @Sql('select * from {table} where id={dto.id} and name={dto.name}').fill(table='User')
        async def get_user(self, dto: UserDTO):...

    async def get_user_by_id(id: str):
        return await Sql('select * from user where id={id}').execute(id=id)


    # 结果可能像这样： (1, [{'id': 0, 'name': 'foo', 'age': 20}])
    ```
    """

    def __init__(self, sql: str, connection_name: str = 'default'):
        """

        Args:
            sql (str): 原始sql语句，用`{变量名}`占位，支持`{ins.a}`、`{arr[0]}`等方式取属性
            connection_name (str, optional): 连接名. Defaults to 'default'.
        """
        self.sql = sql.strip()
        self.connection_name = connection_name
        self.pattern = re.compile(r'{.*?}', flags=re.S)
        # 是否已将插值表达式替换为占位符，只运行一次
        self.formatted: bool = False
        # 占位符的变量，{xxx}、{xxx.xxx}、{xxx[0]}等字符串列表
        self.matched_params: list[str] = []

    @property
    def is_sqlite(self):
        conn = Tortoise.get_connection(self.connection_name)
        return conn.__class__ == SqliteClient

    @property
    def is_mysql(self):
        conn = Tortoise.get_connection(self.connection_name)
        return conn.__class__ == MySQLClient

    @property
    def is_postgresql(self):
        conn = Tortoise.get_connection(self.connection_name)
        return conn.__class__ == AsyncpgDBClient

    @property
    def placeholder(self):
        if self.is_sqlite:
            return '?'
        # pg、mysql的都看作%s，pg的后面再改
        return '%s'

    def _interpolation2placeholder(self):
        """插值表达式转为占位符"""
        # {xxx}替换为sql占位符
        self.sql = self.placeholder.join(self.pattern.split(self.sql))
        # 如果是pg，占位符改为$1、$2、...
        if self.is_postgresql:
            cnt = 1

            def fn(_):
                nonlocal cnt
                res = f'${cnt}'
                cnt += 1
                return res

            self.sql = re.compile(f'{self.placeholder}').sub(fn, self.sql)

    def fill(self, **kwds):
        """向sql语句中的占位符{}填充已知参数，**会直接替换**，不要填充不确定的值，防止sql注入

        Args:
            **kwds (Any)
        """
        for k, v in kwds.items():
            self.sql = self.sql.replace('{' + f'{k}' + '}', v)
        return self

    async def execute(self, **kwds: Any) -> tuple[int, list[dict[Any, Any]]]:
        """非装饰器用法时执行sql

        Args:
            **kwds (Any): 填充`{参数名}`占位符的值，会按参数化查询绑定

        Returns:
            `tuple[int, list[dict[Any, Any]]]`
        """

        async def func(): ...

        set_func_signature(func, kwds)
        return await self(func)(**kwds)

    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, None | tuple[int, list[dict]]]]
    ) -> Callable[P, Coroutine[Any, Any, tuple[int, list[dict]]]]:
        """装饰函数

        Args:
            func (Callable[P, Coroutine[Any, Any, None  |  tuple[int, list[dict]]]]): 不写返回值类型注解或写`tuple[int, list[dict]]`

        Returns:
            Callable[P, Coroutine[Any, Any, tuple[int, list[dict]]]]
        """

        @wraps(func)
        async def wrapper(*args: P.args, **kwds: P.kwargs):
            if not self.formatted:
                # 占位符的变量，{xxx}、{xxx.xxx}、{xxx[0]}等
                self.matched_params = self.pattern.findall(self.sql)
                self._interpolation2placeholder()
                self.formatted = True

            calling_params = get_func_params_dict(func, *args, **kwds)
            # 根据占位符
            actual_params = [
                eval(param[1:-1], calling_params) for param in self.matched_params
            ]
            rows, resp = await Tortoise.get_connection(
                self.connection_name
            ).execute_query(self.sql, actual_params)
            if self.is_sqlite:
                resp = list(map(dict, resp))
            return rows, resp

        return cast(Callable[P, Coroutine[Any, Any, tuple[int, list[dict]]]], wrapper)


class Select(Sql):
    """Select实现，返回`None` | `BaseModel` | `Model` | `list[BaseModel]` | `list[Model]` | `list[dict]`
    >>> Example

    ```python
    # 1. 返回值类型注解为`BaseModel`、`Model`
    class User(BaseModel):
        id: str
        name: str
        age: int

    @Select('select * from user where id={id}')
    async def get_user_by_id1(id: str) -> User:...


    async def get_user_by_id2(id: str) -> User:
        return await Select('select * from user where id={id}').execute(User, id=id)

    # 可能的返回值 User(id='1', name='foo', age=20) 或 None

    # ----------------------------------------------------------------------------------

    # 2. 返回值类型注解为`list[BaseModel]`、`list[Model]`
    @dataclass
    class UserDTO:
        agegt: int

    @Repository
    class Bar:
        @Select('select * from user where age>{dto.agegt}')
        async def query_users(self, dto: UserDTO) -> list[User]:...

    # 可能的返回值 [User(id='2', name='bar', age=21), User(id='3', name='baz', age=22)] 或 []

    # ----------------------------------------------------------------------------------

    # 3. 返回值类型注解为`list[dict]`、None, 返回值是`Sql`返回元组的第二项, 即`list[dict]`


    # ----------------------------------------------------------------------------------
    # 4. Summary

    from pydantic import BaseModel
    from tortoise import Model

    T = TypeVar('T', BaseModel, Model)

    # |       return annotation     |      return value type      |
    # |               T             |            T|None           |
    # |            list[T]          |            list[T]          |
    # |      None|list|list[dict]   |           list[dict]        |

    ```
    """

    @overload
    async def execute(self, expect: type[PM], /, **kwds: Any) -> PM | None: ...
    @overload
    async def execute(self, expect: type[TM], /, **kwds: Any) -> TM | None: ...

    @overload
    async def execute(self, expect: type[list[PM]], /, **kwds: Any) -> list[PM]: ...
    @overload
    async def execute(self, expect: type[list[TM]], /, **kwds: Any) -> list[TM]: ...

    @overload
    async def execute(
        self,
        expect: None | type[list] | type[list[dict]] = None,
        /,
        **kwds: Any,
    ) -> list[dict]: ...

    async def execute(
        self,
        expect: (
            type[PM]
            | type[TM]
            | type[list[PM]]
            | type[list[TM]]
            | None
            | type[list]
            | type[list[dict]]
        ) = None,
        /,
        **kwds: Any,
    ) -> PM | TM | list[PM] | list[TM] | None | list[dict]:
        """非装饰器用法时执行sql

        Args:
            expect (`type[PM] | type[TM] | type[list[PM]] | type[list[TM]] | None | type[list] | type[list[dict]]`, optional): 期望的返回类型，只能按位置传入. Defaults to None.
            **kwds (Any): 填充`{参数名}`占位符的值，会按参数化查询绑定

        Returns:
            `PM | TM | list[PM] | list[TM] | None | list[dict]`: _description_
        """

        async def func(): ...

        set_func_signature(func, kwds)
        setattr(func, '__annotations__', {'return': expect})
        return await self(func)(**kwds)

    @overload
    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, PM]]
    ) -> Callable[P, Coroutine[Any, Any, PM | None]]: ...

    @overload
    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, TM]]
    ) -> Callable[P, Coroutine[Any, Any, TM | None]]: ...

    @overload
    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, list[PM]]]
    ) -> Callable[P, Coroutine[Any, Any, list[PM]]]: ...

    @overload
    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, list[TM]]]
    ) -> Callable[P, Coroutine[Any, Any, list[TM]]]: ...

    @overload
    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, None | list | list[dict]]]
    ) -> Callable[P, Coroutine[Any, Any, list[dict]]]: ...

    def __call__(
        self,
        func: (
            Callable[
                P,
                Coroutine[
                    Any, Any, PM | TM | list[PM] | list[TM] | None | list | list[dict]
                ],
            ]
            | None
        ),
    ) -> Callable[
        P, Coroutine[Any, Any, PM | TM | list[PM] | list[TM] | None | list[dict]]
    ]:
        """

        Args:
            func (`Callable[P, Coroutine[Any, Any, PM  |  list[PM]  |  TM  |  list[TM]  |  list[dict]  |  None]] | None`): _description_

        Returns:
            `Callable[P, Coroutine[Any, Any, PM | list[PM] | TM | list[TM] | list[dict] | None]]`: _description_
        """
        anno = func.__annotations__.get('return')
        super_wrapper = super().__call__(
            cast(
                Callable[P, Coroutine[Any, Any, None | tuple[int, list[dict]]]],
                func,
            )
        )

        @wraps(func)  # type: ignore
        async def wrapper(*args: P.args, **kwds: P.kwargs):
            lines, resp = await super_wrapper(*args, **kwds)
            if anno is None or anno is list:
                return resp
            elif get_origin(anno) is list:
                arg = get_args(anno)[0]
                return [arg(**i) for i in resp]
            else:
                if lines > 1:
                    warn(
                        f'查到了 {lines} 条结果, 但期望类型是 "{anno.__name__}", 因此只返回第一条结果'
                    )
                return anno(**resp[0]) if len(resp) > 0 else None

        return wrapper


class Insert(Sql):
    """用法同`Sql`

    > 返回值类型注解为`None`|`int`，始终返回`int`，表示`操作行数`

    """

    async def execute(self, **kwds: Any) -> int:
        """执行`insert`

        >>> Exampe

        ```python
        @Insert('insert into {user} values("foo", 20, 1)').fill(user=UserDO.Meta.table)
        async def insert_user():...

        rows: int = await insert_user()

        rows: int = await Insert('insert into {user} values({name}, {age}, 1)').fill(user=UserDO.Meta.table).execute(name='foo', age=20)
        ```

        """

        return cast(int, await super().execute(**kwds))

    def __call__(
        self, func: Callable[P, Coroutine[Any, Any, None | int]]
    ) -> Callable[P, Coroutine[Any, Any, int]]:
        """

        Args:
            func (`Callable[P, Coroutine[Any, Any, None  |  int]]`): _description_

        Returns:
            `Callable[P, Coroutine[Any, Any, int]]`: _description_
        """
        super_wrapper = super().__call__(
            cast(
                Callable[P, Coroutine[Any, Any, None | tuple[int, list[dict]]]],
                func,
            )
        )

        @wraps(func)
        async def wrapper(*args: P.args, **kwds: P.kwargs) -> int:
            return (await super_wrapper(*args, **kwds))[0]

        return wrapper


class Update(Insert):
    """

    > 返回值类型注解为`None`|`int`，始终返回`int`，表示`操作行数`

    """

    async def execute(self, **kwds: Any) -> int:
        """执行`update`

        用法同`Insert`
        """

        return await super().execute(**kwds)


class Delete(Insert):
    """

    > 返回值类型注解为`None`|`int`，始终返回`int`，表示`操作行数`

    """

    async def execute(self, **kwds: Any) -> int:
        """执行`delete`

        用法同`Insert`
        """

        return await super().execute(**kwds)
````

### 4.2 测试与示例项目（tests/）

#### `tests/conftest.py`

- 状态：修改，改动 +1 / -1

```python
from httpx import ASGITransport, AsyncClient
from fastapi.testclient import TestClient
import pytest
import pytest_asyncio
from tortoise import Tortoise
from src.test_project.app import app


@pytest.fixture(scope='module')
def app_instance():
    yield app


@pytest.fixture(scope='module')
def test_app1_client():
    client = TestClient(app, base_url='http://test/app1')
    yield client


@pytest.fixture(scope='module')
def test_app2_client():
    client = TestClient(app, base_url='http://test/app2')
    yield client


@pytest.fixture(scope='module')
def test_app1_async_client():
    ac = AsyncClient(transport=ASGITransport(app=app), base_url="http://test1/app1")
    yield ac


@pytest.fixture(scope='module')
def test_app2_async_client():
    ac = AsyncClient(transport=ASGITransport(app=app), base_url="http://test1/app2")
    yield ac


@pytest_asyncio.fixture(scope="function", autouse=True)
async def init_db():
    await Tortoise.init(
        db_url='sqlite://:memory:',
        modules={'models': ['src.test_project.app1.modules.tortoise.model']},
    )
    await Tortoise.generate_schemas()
    yield
    await Tortoise._drop_databases()
```

#### `tests/main.py`

- 状态：修改，改动 +1 / -1

```python
import uvicorn


if __name__ == '__main__':
    uvicorn.run('src.test_project.app:app', reload=True)
```

#### `tests/src/order_system/app.py`

- 状态：新增，改动 +12 / -0

```python
from fastapi import FastAPI

from fastapi_boot.core import provide_app
from src.order_system.shared.lifespan import lifespan
from src.order_system.modules.menu.controller import MenuController
from src.order_system.modules.order.controller import OrderController
from src.order_system.modules.user.controller import UserController

app = provide_app(
    app=FastAPI(lifespan=lifespan),
    controllers=[UserController, MenuController, OrderController],
)
```

#### `tests/src/order_system/config.py`

- 状态：新增，改动 +6 / -0

```python
from typing import Final


class TortoiseConfig:
    db_url: Final[str] = 'sqlite://:memory:'
    modules: Final[list[str]] = ['src.order_system.shared.models']
```

#### `tests/src/order_system/main.py`

- 状态：新增，改动 +5 / -0

```python
import uvicorn


if __name__ == '__main__':
    uvicorn.run('src.order_system.app:app', port=8001, reload=True)
```

#### `tests/src/order_system/modules/menu/controller.py`

- 状态：新增，改动 +35 / -0

```python
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import Controller, Get, Post
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.menu.schema import DishCreate, DishVO
from src.order_system.modules.menu.service import MenuService


@Controller('/menu', tags=['菜品'])
class MenuController:
    menu_service: MenuService

    @Get('/dishes', response_model=BaseResp[list[DishVO]])
    async def get_all_dishes(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部菜品"""
        return BaseResp(
            data=await self.menu_service.get_all(page['offset'], page['limit'])
        )

    @Get('/dishes/{dish_id}', response_model=BaseResp[DishVO])
    async def get_dish(self, dish_id: int):
        """查询菜品详情"""
        dish = await self.menu_service.get_by_id(dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        return BaseResp(data=dish)

    @Post('/dishes', response_model=BaseResp[int])
    async def create_dish(self, dto: DishCreate):
        """新增菜品"""
        return BaseResp(data=await self.menu_service.create(dto))
```

#### `tests/src/order_system/modules/menu/dao.py`

- 状态：新增，改动 +30 / -0

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select, Update
from src.order_system.shared.models import Dish
from src.order_system.modules.menu.schema import DishCreate, DishVO


@Injectable
class MenuDao:
    @Insert('insert into "{table}" (name, price, stock) values ({dish.name}, {dish.price}, {dish.stock})').fill(
        table=Dish.Meta.table
    )
    async def create(self, dish: DishCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=Dish.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[DishVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=Dish.Meta.table)
    async def get_by_id(self, id: int) -> DishVO: ...

    @Update('update "{table}" set stock = stock - {quantity} where id={id}').fill(
        table=Dish.Meta.table
    )
    async def reduce_stock(self, id: int, quantity: int) -> int: ...

    @Update('update "{table}" set stock = stock + {quantity} where id={id}').fill(
        table=Dish.Meta.table
    )
    async def increase_stock(self, id: int, quantity: int) -> int: ...
```

#### `tests/src/order_system/modules/menu/schema.py`

- 状态：新增，改动 +14 / -0

```python
from pydantic import BaseModel, Field


class DishCreate(BaseModel):
    name: str = Field(max_length=50)
    price: int = Field(gt=0)
    stock: int = Field(ge=0)


class DishVO(BaseModel):
    id: int
    name: str
    price: int
    stock: int
```

#### `tests/src/order_system/modules/menu/service.py`

- 状态：新增，改动 +24 / -0

```python
from fastapi_boot.core import Injectable
from src.order_system.modules.menu.dao import MenuDao
from src.order_system.modules.menu.schema import DishCreate, DishVO


@Injectable
class MenuService:
    menu_dao: MenuDao

    async def create(self, dto: DishCreate) -> int:
        return await self.menu_dao.create(dto)

    async def get_all(self, offset: int, limit: int) -> list[DishVO]:
        return await self.menu_dao.get_all(offset, limit)

    async def get_by_id(self, dish_id: int) -> DishVO | None:
        return await self.menu_dao.get_by_id(dish_id)

    async def has_stock(self, dish_id: int, quantity: int) -> bool:
        dish = await self.menu_dao.get_by_id(dish_id)
        return dish is not None and dish.stock >= quantity

    async def reduce_stock(self, dish_id: int, quantity: int) -> int:
        return await self.menu_dao.reduce_stock(dish_id, quantity)
```

#### `tests/src/order_system/modules/order/controller.py`

- 状态：新增，改动 +64 / -0

```python
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import (
    Controller,
    Get,
    Prefix,
    Post,
    use_dep,
    use_http_middleware,
)
from src.order_system.shared.hooks.use_auth import use_current_user_id
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.middlewares.request_log import request_log_middleware
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.order.schema import OrderCreate, OrderVO
from src.order_system.modules.order.service import OrderService


@Controller('/orders', tags=['订单'])
class OrderController:
    order_service: OrderService
    # 日志中间件只作用于本层直接定义的查询接口
    log = use_http_middleware(request_log_middleware)

    @Get('/all', response_model=BaseResp[list[OrderVO]])
    async def get_all_orders(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部订单"""
        return BaseResp(
            data=await self.order_service.get_all(page['offset'], page['limit'])
        )

    @Get('/{order_id}', response_model=BaseResp[OrderVO])
    async def get_order(self, order_id: int):
        """查询订单详情"""
        order = await self.order_service.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        return BaseResp(data=order)

    # 写操作收敛到同一层：该层单独做登录校验与日志，查询接口不受影响
    @Prefix()
    class AuthorizedOrderController:
        order_service: OrderService
        current_user_id: int = use_dep(use_current_user_id)
        log = use_http_middleware(request_log_middleware)

        @Post(response_model=BaseResp[int])
        async def create_order(self, dto: OrderCreate):
            """创建订单"""
            return BaseResp(
                data=await self.order_service.create_order(dto, self.current_user_id)
            )

        @Post('/{order_id}/cancel', response_model=BaseResp[OrderVO])
        async def cancel_order(self, order_id: int):
            """取消订单"""
            return BaseResp(
                data=await self.order_service.cancel_order(
                    order_id, self.current_user_id
                )
            )
```

#### `tests/src/order_system/modules/order/dao.py`

- 状态：新增，改动 +26 / -0

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select, Update
from src.order_system.shared.models import Order
from src.order_system.modules.order.schema import OrderCreate, OrderVO


@Injectable
class OrderDao:
    @Insert(
        'insert into "{table}" (user_id, dish_id, quantity, status) '
        "values ({order.user_id}, {order.dish_id}, {order.quantity}, 'created')"
    ).fill(table=Order.Meta.table)
    async def create(self, order: OrderCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=Order.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[OrderVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=Order.Meta.table)
    async def get_by_id(self, id: int) -> OrderVO: ...

    @Update('update "{table}" set status={status} where id={id}').fill(
        table=Order.Meta.table
    )
    async def update_status(self, id: int, status: str) -> int: ...
```

#### `tests/src/order_system/modules/order/schema.py`

- 状态：新增，改动 +16 / -0

```python
from typing import Literal
from pydantic import BaseModel, Field


class OrderCreate(BaseModel):
    user_id: int
    dish_id: int
    quantity: int = Field(gt=0)


class OrderVO(BaseModel):
    id: int
    user_id: int
    dish_id: int
    quantity: int
    status: Literal['created', 'cancelled']
```

#### `tests/src/order_system/modules/order/service.py`

- 状态：新增，改动 +50 / -0

```python
from fastapi import HTTPException
from fastapi_boot.core import Injectable
from src.order_system.modules.menu.dao import MenuDao
from src.order_system.modules.order.dao import OrderDao
from src.order_system.modules.order.schema import OrderCreate, OrderVO
from src.order_system.modules.user.dao import UserDao


@Injectable
class OrderService:
    order_dao: OrderDao
    menu_dao: MenuDao
    user_dao: UserDao

    async def create_order(self, dto: OrderCreate, current_user_id: int) -> int:
        # 只能以当前登录用户身份下单，禁止替他人下单
        if dto.user_id != current_user_id:
            raise HTTPException(status_code=403, detail='Forbidden')
        if await self.user_dao.get_by_id(dto.user_id) is None:
            raise HTTPException(status_code=404, detail='User Not Found')
        dish = await self.menu_dao.get_by_id(dto.dish_id)
        if dish is None:
            raise HTTPException(status_code=404, detail='Dish Not Found')
        if dish.stock < dto.quantity:
            raise HTTPException(status_code=400, detail='Out of stock')
        line_cnt = await self.order_dao.create(dto)
        await self.menu_dao.reduce_stock(dto.dish_id, dto.quantity)
        return line_cnt

    async def cancel_order(self, order_id: int, current_user_id: int) -> OrderVO:
        order = await self.order_dao.get_by_id(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        # 只能取消自己的订单
        if order.user_id != current_user_id:
            raise HTTPException(status_code=403, detail='Forbidden')
        if order.status != 'created':
            raise HTTPException(status_code=400, detail='Order Already Cancelled')
        await self.order_dao.update_status(order_id, 'cancelled')
        await self.menu_dao.increase_stock(order.dish_id, order.quantity)
        updated = await self.order_dao.get_by_id(order_id)
        if updated is None:
            raise HTTPException(status_code=404, detail='Order Not Found')
        return updated

    async def get_all(self, offset: int, limit: int) -> list[OrderVO]:
        return await self.order_dao.get_all(offset, limit)

    async def get_by_id(self, order_id: int) -> OrderVO | None:
        return await self.order_dao.get_by_id(order_id)
```

#### `tests/src/order_system/modules/user/controller.py`

- 状态：新增，改动 +35 / -0

```python
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi_boot.core import Controller, Get, Post
from src.order_system.shared.hooks.use_pagination import use_pagination
from src.order_system.shared.schema import BaseResp
from src.order_system.modules.user.schema import UserCreate, UserVO
from src.order_system.modules.user.service import UserService


@Controller('/users', tags=['用户'])
class UserController:
    user_service: UserService

    @Get('/all', response_model=BaseResp[list[UserVO]])
    async def get_all_users(
        self, page: Annotated[dict[str, int], Depends(use_pagination)]
    ):
        """查询全部用户"""
        return BaseResp(
            data=await self.user_service.get_all(page['offset'], page['limit'])
        )

    @Get('/{user_id}', response_model=BaseResp[UserVO])
    async def get_user(self, user_id: int):
        """查询用户详情"""
        user = await self.user_service.get_by_id(user_id)
        if user is None:
            raise HTTPException(status_code=404, detail='User Not Found')
        return BaseResp(data=user)

    @Post(response_model=BaseResp[int])
    async def create_user(self, dto: UserCreate):
        """创建用户"""
        return BaseResp(data=await self.user_service.create(dto))
```

#### `tests/src/order_system/modules/user/dao.py`

- 状态：新增，改动 +20 / -0

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Insert, Select
from src.order_system.shared.models import User
from src.order_system.modules.user.schema import UserCreate, UserVO


@Injectable
class UserDao:
    @Insert('insert into "{table}" (name, phone) values ({user.name}, {user.phone})').fill(
        table=User.Meta.table
    )
    async def create(self, user: UserCreate) -> int: ...

    @Select('select * from "{table}" order by id limit {limit} offset {offset}').fill(
        table=User.Meta.table
    )
    async def get_all(self, offset: int, limit: int) -> list[UserVO]: ...

    @Select('select * from "{table}" where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

#### `tests/src/order_system/modules/user/schema.py`

- 状态：新增，改动 +12 / -0

```python
from pydantic import BaseModel, Field


class UserCreate(BaseModel):
    name: str = Field(max_length=20)
    phone: str


class UserVO(BaseModel):
    id: int
    name: str
    phone: str
```

#### `tests/src/order_system/modules/user/service.py`

- 状态：新增，改动 +17 / -0

```python
from fastapi_boot.core import Injectable
from src.order_system.modules.user.dao import UserDao
from src.order_system.modules.user.schema import UserCreate, UserVO


@Injectable
class UserService:
    user_dao: UserDao

    async def create(self, dto: UserCreate) -> int:
        return await self.user_dao.create(dto)

    async def get_all(self, offset: int, limit: int) -> list[UserVO]:
        return await self.user_dao.get_all(offset, limit)

    async def get_by_id(self, user_id: int) -> UserVO | None:
        return await self.user_dao.get_by_id(user_id)
```

#### `tests/src/order_system/shared/hooks/__init__.py`

- 状态：新增，改动 +0 / -0

```python

```

#### `tests/src/order_system/shared/hooks/use_auth.py`

- 状态：新增，改动 +27 / -0

```python
from typing import Annotated

from fastapi import Header, HTTPException


def use_current_user_id(
    authorization: Annotated[
        str | None,
        Header(
            alias='Authorization',
            examples={'demo': {'value': 'Bearer 1'}},  # type: ignore[arg-type]
        ),
    ] = None,
) -> int:
    """从 Authorization 头解析 Bearer 后的用户 ID（演示用法）；缺失或非法返回 401"""
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(
            status_code=401, detail='Missing or invalid Authorization header'
        )
    token = authorization[len('Bearer ') :].strip()
    try:
        user_id = int(token)
    except ValueError:
        raise HTTPException(status_code=401, detail='Invalid token')
    if user_id <= 0:
        raise HTTPException(status_code=401, detail='Invalid token')
    return user_id
```

#### `tests/src/order_system/shared/hooks/use_pagination.py`

- 状态：新增，改动 +9 / -0

```python
from fastapi import Query


def use_pagination(
    page: int = Query(1, ge=1, description='页码，从 1 开始'),
    page_size: int = Query(10, ge=1, le=100, description='每页数量'),
) -> dict[str, int]:
    """公共分页 hook：转换为 SQL 的 offset / limit"""
    return {'offset': (page - 1) * page_size, 'limit': page_size}
```

#### `tests/src/order_system/shared/lifespan.py`

- 状态：新增，改动 +21 / -0

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from tortoise.contrib.fastapi import RegisterTortoise

from src.order_system.config import TortoiseConfig
from src.order_system.shared.models import Dish, User

_register = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules={'models': TortoiseConfig.modules},
    generate_schemas=True,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with _register:
        await User.create(id=1, name='张三', phone='13800000000')
        await Dish.create(id=1, name='宫保鸡丁', price=28, stock=10)
        await Dish.create(id=2, name='鱼香肉丝', price=26, stock=8)
        yield
```

#### `tests/src/order_system/shared/middlewares/__init__.py`

- 状态：新增，改动 +0 / -0

```python

```

#### `tests/src/order_system/shared/middlewares/request_log.py`

- 状态：新增，改动 +21 / -0

```python
import time
from collections.abc import Callable, Coroutine
from typing import Any

from fastapi import Request, Response


async def request_log_middleware(
    request: Request,
    call_next: Callable[[Request], Coroutine[Any, Any, Response]],
) -> Response:
    """记录请求方法、路径、状态码与耗时，并回写耗时响应头"""
    start = time.perf_counter()
    response = await call_next(request)
    cost_ms = (time.perf_counter() - start) * 1000
    print(
        f'{request.method} {request.url.path} -> '
        f'{response.status_code} ({cost_ms:.1f}ms)'
    )
    response.headers['X-Request-Duration-Ms'] = f'{cost_ms:.1f}'
    return response
```

#### `tests/src/order_system/shared/models/__init__.py`

- 状态：新增，改动 +5 / -0

```python
from .menu import Dish
from .order import Order
from .user import User

__all__ = ['Dish', 'Order', 'User']
```

#### `tests/src/order_system/shared/models/menu.py`

- 状态：新增，改动 +11 / -0

```python
from tortoise import Model, fields


class Dish(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=50)
    price = fields.IntField()
    stock = fields.IntField()

    class Meta:
        table = 'dish'
```

#### `tests/src/order_system/shared/models/order.py`

- 状态：新增，改动 +12 / -0

```python
from tortoise import Model, fields


class Order(Model):
    id = fields.IntField(primary_key=True, generated=True)
    user_id = fields.IntField()
    dish_id = fields.IntField()
    quantity = fields.IntField()
    status = fields.CharField(max_length=20, default='created')

    class Meta:
        table = 'order'
```

#### `tests/src/order_system/shared/models/user.py`

- 状态：新增，改动 +10 / -0

```python
from tortoise import Model, fields


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    phone = fields.CharField(max_length=20)

    class Meta:
        table = 'user'
```

#### `tests/src/order_system/shared/schema.py`

- 状态：新增，改动 +10 / -0

```python
from typing import Generic, TypeVar
from pydantic import BaseModel

T = TypeVar('T')


class BaseResp(BaseModel, Generic[T]):
    code: int = 200
    msg: str = '请求成功'
    data: T | None = None
```

#### `tests/src/subapp_demo/app1/controller.py`

- 状态：新增，改动 +8 / -0

```python
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'app1'
```

#### `tests/src/subapp_demo/app1/main.py`

- 状态：新增，改动 +4 / -0

```python
from fastapi_boot.core import provide_app
from app1.controller import UserController

app = provide_app(controllers=[UserController])
```

#### `tests/src/subapp_demo/app2/controller.py`

- 状态：新增，改动 +8 / -0

```python
from fastapi_boot.core import Controller, Get


@Controller('/order')
class OrderController:
    @Get()
    def fn(self):
        return 'app2'
```

#### `tests/src/subapp_demo/app2/main.py`

- 状态：新增，改动 +4 / -0

```python
from fastapi_boot.core import provide_app
from app2.controller import OrderController

app = provide_app(controllers=[OrderController])
```

#### `tests/src/subapp_demo/main.py`

- 状态：新增，改动 +12 / -0

```python
import uvicorn
from fastapi import FastAPI

from app1.main import app as app1
from app2.main import app as app2

app = FastAPI()
app.mount('/app1', app1)
app.mount('/app2', app2)

if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

#### `tests/src/test_code/test_common_dependency.py`

- 状态：新增，改动 +16 / -0

```python
from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_use_dep_path_validation(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/items/1')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': '苹果'}

    resp = await test_app1_async_client.get('/items/99')
    assert resp.status_code == 404
    assert resp.json() == {'detail': 'Item Not Found'}

    resp = await test_app1_async_client.get('/items/abc')
    assert resp.status_code == 422
```

#### `tests/src/test_code/test_di.py`

- 状态：修改，改动 +8 / -64

```python
from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_dependency_injection(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/di/greet', params={'name': 'world'})
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'hello, world / 你好，world / hello/你好',
    }

    resp = await test_app1_async_client.get('/di/greet')
    assert resp.status_code == 422
```

#### `tests/src/test_code/test_endpoint.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -30

```python
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx import Response, AsyncClient
import pytest


def test_cbv(test_app1_client: TestClient):
    resp: Response = test_app1_client.get('/cbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 0, 'msg': 'cbv_get'}

    resp: Response = test_app1_client.post(
        '/cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7'
    )
    assert resp.status_code == 200
    assert resp.json() == {'code': 0, 'msg': 'cbv_prefix_post'}


@pytest.mark.asyncio
async def test_fbv(test_app1_async_client: AsyncClient):
    resp: Response = await test_app1_async_client.put('/fbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 0, 'msg': 'fbv_put'}


def test_websocket(app_instance: FastAPI):
    client = TestClient(app_instance)
    with client.websocket_connect('/app1/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
```

#### `tests/src/test_code/test_mcp.py`

- 状态：新增，改动 +36 / -0

```python
from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_mcp_examples(test_app1_async_client: AsyncClient):
    resp = await test_app1_async_client.get('/mcp/greet', params={'name': 'world'})
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'hello world',
    }

    resp = await test_app1_async_client.get('/mcp/greet')
    assert resp.status_code == 422

    resp = await test_app1_async_client.get('/mcp/echo/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {'text': 'hello'},
    }

    resp = await test_app1_async_client.get('/mcp-bare', params={'q': 'hello'})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 'hello'}}

    resp = await test_app1_async_client.get('/mcp-fbv/get')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'mcp_fbv_get',
    }
```

#### `tests/src/test_code/test_middleware.py`

- 状态：修改，改动 +8 / -0

```python
from fastapi.testclient import TestClient
from httpx import AsyncClient
import pytest

from src.test_project.shared import MiddlewareCounter


@pytest.mark.asyncio
async def test_middleware_local(
    test_app1_client: TestClient, test_app1_async_client: AsyncClient
):
    init_count = MiddlewareCounter.count

    # local http middleware*2
    resp = await test_app1_async_client.get('/middleware/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'ok'}
    assert MiddlewareCounter.count == init_count + 2  # 两次local
    init_count = MiddlewareCounter.count

    # @Prefix 块内中间件只作用于本层，不受外层中间件影响
    resp = await test_app1_async_client.get('/middleware/scoped/local')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'scoped ok'}
    assert MiddlewareCounter.count == init_count + 10
    init_count = MiddlewareCounter.count

    # websocket middleware
    #  /app1不能少
    with test_app1_client.websocket_connect('/app1/middleware/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
        assert MiddlewareCounter.count == init_count - 1
        init_count = MiddlewareCounter.count
```

#### `tests/src/test_code/test_routing.py`

- 状态：新增，改动 +73 / -0

```python
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx import Response, AsyncClient
import pytest


def test_cbv(test_app1_client: TestClient):
    resp: Response = test_app1_client.get('/cbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'cbv_get'}

    resp: Response = test_app1_client.get('/cbv/multi')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'multi_method'}

    resp: Response = test_app1_client.post('/cbv/multi')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'multi_method'}

    resp: Response = test_app1_client.post(
        '/cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7'
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'cbv_prefix_post',
    }

    # HEAD 路由无响应体
    resp = test_app1_client.head('/cbv/head')
    assert resp.status_code == 200
    assert resp.content == b''

    resp = test_app1_client.patch('/cbv/patch')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'patch'}

    resp = test_app1_client.options('/cbv/options')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'options'}

    resp = test_app1_client.request('TRACE', '/cbv/trace')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'trace'}


@pytest.mark.asyncio
async def test_fbv(test_app1_async_client: AsyncClient):
    resp: Response = await test_app1_async_client.get('/bare', params={'q': 'hello'})
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': {'q': 'hello'}}

    resp: Response = await test_app1_async_client.put('/fbv')
    assert resp.status_code == 200
    assert resp.json() == {'code': 200, 'msg': '请求成功', 'data': 'fbv_put'}

    resp: Response = await test_app1_async_client.get(
        '/mcp1/get', params={'name': 'hello'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {'name': 'hello'},
    }


def test_websocket(app_instance: FastAPI):
    client = TestClient(app_instance)
    with client.websocket_connect('/app1/websocket') as websocket:
        data = websocket.receive_json()
        assert data == {"msg": "Hello WebSocket"}
```

#### `tests/src/test_code/test_subapp.py`

- 状态：修改，改动 +47 / -2

```python
from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_middleware_subapp(
    test_app1_async_client: AsyncClient, test_app2_async_client: AsyncClient
):
    resp = await test_app1_async_client.get('/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'world from subapp1',
    }

    resp = await test_app2_async_client.get('/hello')
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': 'world from subapp2',
    }

    resp = await test_app2_async_client.get(
        '/user/u1', params={'position': 'developer'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'id': 'u1',
            'name': '张三',
            'gender': '男',
            'position': 'developer',
            'department': '平台研发',
            'level': 1,
        },
    }

    resp = await test_app2_async_client.get('/user/u1')
    assert resp.status_code == 422

    resp = await test_app2_async_client.get(
        '/mcp/user/u1', params={'position': 'developer'}
    )
    assert resp.status_code == 200
    assert resp.json() == {
        'code': 200,
        'msg': '请求成功',
        'data': {
            'id': 'u1',
            'name': '张三',
            'gender': '男',
            'position': 'developer',
            'department': '平台研发',
            'level': 1,
        },
    }
```

#### `tests/src/test_code/test_tortoise.py`

- 状态：重命名（由 `tests/src/test_code/test_tortoise_utils.py` 重命名），改动 +32 / -1

```python
from httpx import AsyncClient
import pytest


@pytest.mark.asyncio
async def test_tortoise_utils(test_app1_async_client: AsyncClient):
    # clear
    resp = await test_app1_async_client.delete('/user/all')
    assert resp.status_code == 200

    # get cnt
    resp = await test_app1_async_client.get('/user/all')
    assert resp.status_code == 200
    init_cnt = len(resp.json()['data'])

    # 缺少必填参数
    resp = await test_app1_async_client.get('/user')
    assert resp.status_code == 422

    resp = await test_app1_async_client.post(
        '/user', json={'id': 1, 'name': 'zhangsan'}
    )
    assert resp.status_code == 422

    # create
    resp = await test_app1_async_client.post(
        '/user', json={'id': 1, 'name': 'zhangsan', 'age': 20}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 1

    resp = await test_app1_async_client.get('/user/all')
    assert resp.status_code == 200
    assert len(resp.json()['data']) == init_cnt + 1

    resp = await test_app1_async_client.get('/user/cnt')
    assert resp.status_code == 200
    assert resp.json()['data'] == init_cnt + 1

    # get by name
    resp = await test_app1_async_client.get('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    user = resp.json()['data'][0]
    assert user['name'] == 'zhangsan'
    assert user['age'] == 20

    # update age
    resp = await test_app1_async_client.put(
        '/user', json={'id': 1, 'name': 'zhangsan', 'age': 21}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 1

    resp = await test_app1_async_client.get('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    assert resp.json()['data'][0]['age'] == 21

    # update not exists
    resp = await test_app1_async_client.put(
        '/user', json={'id': 1, 'name': 'nobody', 'age': 21}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == 0

    # 注入式参数只会当作普通值参与参数绑定，不会改写查询条件
    resp = await test_app1_async_client.get(
        '/user', params={'name': 'a" or "1"="1'}
    )
    assert resp.status_code == 200
    assert resp.json()['data'] == []

    # delete by name
    resp = await test_app1_async_client.delete('/user', params={'name': 'zhangsan'})
    assert resp.status_code == 200
    assert resp.json()['data'] == 1
```

#### `tests/src/test_project/app1/config.py`

- 状态：修改，改动 +1 / -1

```python
from typing import Final


class TortoiseConfig:
    db_url: Final[str] = 'sqlite://:memory:'
    modules: Final[list[str]] = ['src.test_project.app1.modules.tortoise.model']
```

#### `tests/src/test_project/app1/main.py`

- 状态：修改，改动 +17 / -6

```python
from fastapi_boot.core import provide_app
from .modules.routing.cbv import EndpointController
from .modules.routing.fbv import fbv_controllers
from .modules.routing.websocket import WebSocketController
from .modules.di.controller import DIController
from .modules.common_dependency.controller import ItemController
from .modules.middleware.controller import MiddlewareController
from .modules.subapp.controller import SubAppController
from .modules.mcp.controller import MCPController
from .modules.mcp.fbv import mcp_fbv_controllers
from .modules.tortoise.controller import UserController

# 注册顺序与文档教程章节顺序保持一致：
# 路由与视图 → 依赖注入 → 公共依赖 → 中间件 → 子应用 → MCP → Tortoise
app = provide_app(
    controllers=[
        EndpointController,
        *fbv_controllers,
        WebSocketController,
        DIController,
        ItemController,
        MiddlewareController,
        SubAppController,
        MCPController,
        *mcp_fbv_controllers,
        UserController,
    ]
)
```

#### `tests/src/test_project/app1/modules/book/controller.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -56

```python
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
```

#### `tests/src/test_project/app1/modules/book/hooks.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -12

```python
from typing import Annotated
from fastapi import HTTPException, Path
from fastapi_boot.core import inject
from src.test_project.app1.modules.book.service import BookService


def use_path_book_name(name: Annotated[str, Path()]) -> str:
    """确保书名一定存在"""
    book_service = inject(BookService)
    if not book_service.exist_book(name):
        raise HTTPException(status_code=404, detail='Book Not Found')
    return name
```

#### `tests/src/test_project/app1/modules/book/models.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -62

```python
from typing import Annotated

from pydantic import BaseModel, Field
from fastapi_boot.core import Bean

globalId = 0


def get_id():
    global globalId
    globalId += 1
    return globalId


class BookDTO(BaseModel):
    name: str = Field(max_length=10)
    author: str
    price: int | float = Field(gt=0)


class Book(BookDTO):
    id: int = Field(default_factory=get_id)

    def update(self, dto: BookDTO):
        self.name = self.name if dto.name is None else dto.name
        self.author = self.author if dto.author is None else dto.author
        self.price = self.price if dto.price is None else dto.price
        return self

    @classmethod
    def from_dto(cls, dto: BookDTO):
        return cls(**dto.model_dump())


@Bean('三国演义')
def fn1() -> Book:
    return Book(name='三国演义', author='罗贯中', price=100)


@Bean('水浒传')
def fn2() -> Book:
    return Book(name='水浒传', author='施耐庵', price=110)


@Bean('红楼梦')
def fn3() -> Book:
    return Book(name='红楼梦', author='曹雪芹', price=120)


@Bean('西游记')
def fn4() -> Book:
    return Book(name='西游记', author='吴承恩', price=130)


@Bean('四大名著')
def fn5(
    book1: Annotated[Book, '三国演义'],
    book2: Annotated[Book, '水浒传'],
    book3: Annotated[Book, '红楼梦'],
    book4: Annotated[Book, '西游记'],
) -> list[Book]:
    return [book1, book2, book3, book4]
```

#### `tests/src/test_project/app1/modules/book/service.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -41

```python
from typing import Annotated

from fastapi_boot.core import Injectable
from src.test_project.app1.modules.book.models import Book, BookDTO


@Injectable
class BookService:

    def __init__(self, books: Annotated[list[Book], '四大名著']) -> None:
        self.books = {book.name: book for book in books}

    def exist_book(self, name: str):
        return name in self.books

    def add_book(self, dto: BookDTO):
        if self.exist_book(dto.name):
            return False
        self.books[dto.name] = Book.from_dto(dto)
        return True

    def delete_book(self, name: str):
        # if not self.exist_book(name):
        #     return False
        del self.books[name]
        return True

    def update_book(self, dto: BookDTO):
        if not self.exist_book(dto.name):
            return False
        self.books[dto.name].update(dto)
        return True

    def get_book(self, name: str):
        return self.books.get(name)

    def get_all_books(self):
        return list(self.books.values())

    def get_book_cnt(self):
        return len(self.books)
```

#### `tests/src/test_project/app1/modules/common_dependency/controller.py`

- 状态：新增，改动 +19 / -0

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep
from src.test_project.shared import BaseResp
from .hooks import use_item_exists
from .service import ItemService


@Controller('/items', tags=['公共依赖'])
class ItemController:
    @Prefix()
    class ValidatedItemController:
        # 嵌套层不继承外层属性，需要各自声明注入
        item_service: ItemService
        # use_dep 声明在嵌套层，仅本层接口做路径参数校验
        item_id = use_dep(use_item_exists)

        @Get('/{item_id}', response_model=BaseResp[str])
        async def get_item(self):
            """use_dep 校验路径参数后返回物品名"""
            return BaseResp(data=self.item_service.name(self.item_id))
```

#### `tests/src/test_project/app1/modules/common_dependency/hooks.py`

- 状态：新增，改动 +14 / -0

```python
from typing import Annotated

from fastapi import HTTPException, Path
from fastapi_boot.core import inject

from .service import ItemService


def use_item_exists(item_id: Annotated[int, Path()]) -> int:
    """确保路径参数对应的物品存在，不存在时返回 404"""
    item_service = inject(ItemService)
    if not item_service.exist(item_id):
        raise HTTPException(status_code=404, detail='Item Not Found')
    return item_id
```

#### `tests/src/test_project/app1/modules/common_dependency/service.py`

- 状态：新增，改动 +13 / -0

```python
from fastapi_boot.core import Injectable


@Injectable
class ItemService:
    def __init__(self) -> None:
        self.items = {1: '苹果', 2: '香蕉'}

    def exist(self, item_id: int) -> bool:
        return item_id in self.items

    def name(self, item_id: int) -> str:
        return self.items[item_id]
```

#### `tests/src/test_project/app1/modules/di/controller.py`

- 状态：新增，改动 +26 / -0

```python
from typing import Annotated

from fastapi_boot.core import Controller, Get, inject
from src.test_project.shared import BaseResp
from .service import ChineseGreeter, EnglishGreeter, GreetingPack


@Controller('/di', tags=['依赖注入'])
class DIController:
    # 类属性命名注入
    english: Annotated[EnglishGreeter, 'english']
    # 构造函数注入了 Bean 集合的服务
    pack: GreetingPack

    @Get('/greet', response_model=BaseResp[str])
    def greet(self, name: str):
        """命名依赖注入与集合注入示例"""
        chinese = inject(ChineseGreeter, 'chinese')
        text = ' / '.join(
            [
                self.english.greet(name),
                chinese.greet(name),
                '/'.join(self.pack.all_text()),
            ]
        )
        return BaseResp(data=text)
```

#### `tests/src/test_project/app1/modules/di/service.py`

- 状态：新增，改动 +65 / -0

```python
from typing import Annotated

from fastapi_boot.core import Bean, Injectable


class GreetingConfig:
    def __init__(self, prefix: str) -> None:
        self.prefix = prefix


# 无名 @Bean：按类型注册，供按类型注入
@Bean
def default_greeting_config() -> GreetingConfig:
    return GreetingConfig('hello')


class Greeting:
    def __init__(self, text: str) -> None:
        self.text = text


# 命名 @Bean：按类型 + 名字注册
@Bean('hello')
def hello_greeting() -> Greeting:
    return Greeting('hello')


@Bean('你好')
def chinese_greeting() -> Greeting:
    return Greeting('你好')


# 命名 Bean 也可以是一个集合，用于构造函数注入 list[T]
@Bean('问候语')
def greeting_list() -> list[Greeting]:
    return [hello_greeting(), chinese_greeting()]


# 类属性注入 + 命名注入
@Injectable('english')
class EnglishGreeter:
    config: GreetingConfig

    def greet(self, name: str) -> str:
        return f'{self.config.prefix}, {name}'


# 构造函数参数注入：按类型 + 名字解析
@Injectable('chinese')
class ChineseGreeter:
    def __init__(self, greeting: Annotated[Greeting, '你好']) -> None:
        self.greeting = greeting

    def greet(self, name: str) -> str:
        return f'{self.greeting.text}，{name}'


# 构造函数注入命名 Bean 集合
@Injectable
class GreetingPack:
    def __init__(self, greetings: Annotated[list[Greeting], '问候语']) -> None:
        self.greetings = greetings

    def all_text(self) -> list[str]:
        return [greeting.text for greeting in self.greetings]
```

#### `tests/src/test_project/app1/modules/endpoint/controller.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -45

```python
from fastapi import FastAPI, WebSocket
from fastapi_boot.core import Controller, Get, Prefix, Post, WS, MCPTool


@Controller('/cbv')
class EndpointController:
    @Get()
    def func1(self):
        return {'code': 0, 'msg': 'cbv_get'}

    @Prefix('/prefix1')
    class _:
        @Prefix('/prefix2')
        class _:
            @Prefix('/prefix3')
            class _:
                @Prefix('/prefix4')
                class _:
                    @Prefix('/prefix5')
                    class _:
                        @Prefix('/prefix6')
                        class _:
                            @Prefix('/prefix7')
                            class _:
                                @MCPTool()
                                @Post()
                                async def func2(self):
                                    return {'code': 0, 'msg': 'cbv_prefix_post'}

@MCPTool()
@Controller('/fbv').put('')
async def func3():
    return {'code': 0, 'msg': 'fbv_put'}


@Controller('/websocket')
class WebSocketController:
    @WS()
    async def func4(self, websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()


endpoint_controllers = [EndpointController, func3, WebSocketController]
```

#### `tests/src/test_project/app1/modules/mcp/controller.py`

- 状态：新增，改动 +19 / -0

```python
from fastapi_boot.core import Controller, Get, Prefix, MCPTool
from src.test_project.shared import BaseResp


@Controller('/mcp', tags=['MCP'])
class MCPController:
    @MCPTool('greet_tool')
    @Get('/greet', response_model=BaseResp[str])
    async def greet(self, name: str):
        """MCP 问候接口"""
        return BaseResp(data=f'hello {name}')

    @Prefix()
    class EchoMCPController:
        @MCPTool()
        @Get('/echo/{text}', response_model=BaseResp[dict[str, str]])
        async def echo(self, text: str):
            """MCP 回显接口"""
            return BaseResp(data={'text': text})
```

#### `tests/src/test_project/app1/modules/mcp/fbv.py`

- 状态：新增，改动 +21 / -0

```python
from fastapi_boot.core import Controller, Get, MCPTool
from src.test_project.shared import BaseResp


# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀
@MCPTool()
@Get('/mcp-bare', response_model=BaseResp[dict[str, str]], tags=['MCP'])
def mcp_bare_get(q: str):
    """MCP 顶层 FBV 接口"""
    return BaseResp(data={'q': q})


# 链式 FBV：挂在 Controller 上，共享 Controller 前缀
@MCPTool()
@Controller('/mcp-fbv', tags=['MCP']).get('/get', response_model=BaseResp[str])
def mcp_fbv_get():
    """MCP 链式 FBV 接口"""
    return BaseResp(data='mcp_fbv_get')


mcp_fbv_controllers = [mcp_bare_get, mcp_fbv_get]
```

#### `tests/src/test_project/app1/modules/middleware/controller.py`

- 状态：修改，改动 +30 / -18

```python
from fastapi import WebSocket
from fastapi_boot.core import (
    Controller,
    Get,
    Prefix,
    WS,
    use_http_middleware,
    use_ws_middleware,
)
from src.test_project.shared import BaseResp
from src.test_project.app1.modules.middleware.middleware import (
    counter_plus_one_http_middleware1,
    counter_plus_one_http_middleware2,
    scoped_http_middleware,
    counter_minus_one_websocket_middleware,
)


@Controller('/middleware', tags=['中间件'])
class MiddlewareController:
    http_middlewares = use_http_middleware(
        counter_plus_one_http_middleware1,
        counter_plus_one_http_middleware2,
    )
    ws_middlewares = use_ws_middleware(
        counter_minus_one_websocket_middleware, only_message=True
    )

    @Get('/local', response_model=BaseResp[str])
    def get_local(self):
        """HTTP 中间件接口"""
        print('endpoint /middleware/local')
        return BaseResp(data='ok')

    @WS('/websocket')
    async def ws_local(self, websocket: WebSocket):
        """WebSocket 中间件接口"""
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()

    # @Prefix 块内的中间件只作用于本层直接定义的接口，与上层隔离
    @Prefix('/scoped')
    class ScopedMiddlewareController:
        scoped_middlewares = use_http_middleware(scoped_http_middleware)

        @Get('/local', response_model=BaseResp[str])
        def get_scoped_local(self):
            """Prefix 块内中间件接口"""
            return BaseResp(data='scoped ok')
```

#### `tests/src/test_project/app1/modules/middleware/middleware.py`

- 状态：修改，改动 +23 / -9

```python
from collections.abc import Callable, Coroutine
from typing import Any
from fastapi import Request, Response, WebSocket
from src.test_project.shared import MiddlewareCounter


async def counter_plus_one_http_middleware1(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 1
    print('mid1 before')
    response = await call_next(request)
    print('mid1 after')
    return response


async def counter_plus_one_http_middleware2(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 1
    print('mid2 before')
    response = await call_next(request)
    print('mid2 after')
    return response


async def scoped_http_middleware(
    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]
) -> Response:
    MiddlewareCounter.count += 10
    print('scoped mid before')
    response = await call_next(request)
    print('scoped mid after')
    return response


async def counter_minus_one_websocket_middleware(
    ws: WebSocket, call_next: Callable[[WebSocket], Coroutine[Any, Any, None]]
) -> None:
    MiddlewareCounter.count -= 1
    await call_next(ws)
```

#### `tests/src/test_project/app1/modules/routing/cbv.py`

- 状态：新增，改动 +65 / -0

```python
from fastapi_boot.core import (
    Controller,
    Get,
    Head,
    Options,
    Patch,
    Post,
    Prefix,
    Req,
    Trace,
)
from src.test_project.shared import BaseResp


@Controller('/cbv', tags=['路由与视图'])
class EndpointController:
    @Get(response_model=BaseResp[str])
    def cbv_get(self):
        """CBV 基础 GET 接口"""
        return BaseResp(data='cbv_get')

    @Req('/multi', methods=['GET', 'POST'], response_model=BaseResp[str])
    def multi_method(self):
        """多方法路由接口"""
        return BaseResp(data='multi_method')

    @Head('/head')
    def cbv_head(self):
        """HEAD 接口（无响应体）"""
        return None

    @Patch('/patch', response_model=BaseResp[str])
    def cbv_patch(self):
        """PATCH 接口"""
        return BaseResp(data='patch')

    @Options('/options', response_model=BaseResp[str])
    def cbv_options(self):
        """OPTIONS 接口"""
        return BaseResp(data='options')

    @Trace('/trace', response_model=BaseResp[str])
    def cbv_trace(self):
        """TRACE 接口"""
        return BaseResp(data='trace')

    # 演示 @Prefix 可以任意层级嵌套，路径会逐层拼接
    @Prefix('/prefix1')
    class _:
        @Prefix('/prefix2')
        class _:
            @Prefix('/prefix3')
            class _:
                @Prefix('/prefix4')
                class _:
                    @Prefix('/prefix5')
                    class _:
                        @Prefix('/prefix6')
                        class _:
                            @Prefix('/prefix7')
                            class _:
                                @Post(response_model=BaseResp[str])
                                async def cbv_prefix_post(self):
                                    """多层 Prefix 嵌套接口"""
                                    return BaseResp(data='cbv_prefix_post')
```

#### `tests/src/test_project/app1/modules/routing/fbv.py`

- 状态：新增，改动 +25 / -0

```python
from fastapi_boot.core import Controller, Get
from src.test_project.shared import BaseResp


# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀
@Get('/bare', response_model=BaseResp[dict[str, str]], tags=['路由与视图'])
def bare_get(q: str):
    """顶层 FBV 接口"""
    return BaseResp(data={'q': q})


# 链式 FBV：挂在 Controller 上，共享 Controller 前缀
@Controller('/fbv', tags=['路由与视图']).put('', response_model=BaseResp[str])
async def fbv_put():
    """链式 FBV 接口"""
    return BaseResp(data='fbv_put')


@Controller('/mcp1', tags=['路由与视图']).get('/get', response_model=BaseResp[dict[str, str]])
def get_mcp1(name: str):
    """链式 Controller GET 接口"""
    return BaseResp(data={'name': name})


fbv_controllers = [bare_get, fbv_put, get_mcp1]
```

#### `tests/src/test_project/app1/modules/routing/websocket.py`

- 状态：新增，改动 +12 / -0

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS


@Controller('/websocket')
class WebSocketController:
    @WS()
    async def ws_hello(self, websocket: WebSocket):
        """WebSocket 问候接口"""
        await websocket.accept()
        await websocket.send_json({"msg": "Hello WebSocket"})
        await websocket.close()
```

#### `tests/src/test_project/app1/modules/subapp/controller.py`

- 状态：修改，改动 +6 / -4

```python
from fastapi_boot.core import Controller, Get
from src.test_project.shared import BaseResp


@Controller('/hello', tags=['子应用'])
class SubAppController:
    @Get(response_model=BaseResp[str])
    def hello(self):
        """app1 子应用接口"""
        return BaseResp(data='world from subapp1')
```

#### `tests/src/test_project/app1/modules/tortoise/controller.py`

- 状态：重命名（由 `tests/src/test_project/app1/modules/tortoise_utils/controller.py` 重命名），改动 +21 / -5

```python
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, Put, Delete
from src.test_project.shared import BaseResp
from .service import UserService
from .model import UserDTO, UserVO


@Controller('/user', tags=['Tortoise'])
class UserController:
    user_service: UserService

    @Get('/all', response_model=BaseResp[list[UserVO]])
    async def get_all_user(self):
        """查询全部用户"""
        users = await self.user_service.get_all()
        return BaseResp(data=users)

    @Get('/cnt', response_model=BaseResp[int])
    async def get_user_cnt(self):
        """统计用户数量"""
        cnt = await self.user_service.count()
        return BaseResp(data=cnt)

    @Get(response_model=BaseResp[list[UserVO]])
    async def get_user_by_name(self, name: Annotated[str, Query(description='用户名')]):
        """查询用户"""
        users = await self.user_service.get_by_name(name)
        return BaseResp(data=users)

    @Post(response_model=BaseResp[int])
    async def create_user(self, dto: UserDTO):
        """创建用户"""
        line_cnt = await self.user_service.create(dto)
        return BaseResp(data=line_cnt)

    @Put(response_model=BaseResp[int])
    async def update_user_age(self, dto: UserDTO):
        """更新用户年龄"""
        cnt = await self.user_service.update_age(dto)
        return BaseResp(data=cnt)

    @Delete('/all', response_model=BaseResp[int])
    async def clear_users(self):
        """清空用户"""
        cnt = await self.user_service.clear()
        return BaseResp(data=cnt)

    @Delete(response_model=BaseResp[int])
    async def delete_by_name(self, name: Annotated[str, Query(description='用户名')]):
        """删除用户"""
        cnt = await self.user_service.delete_by_name(name)
        return BaseResp(data=cnt)
```

#### `tests/src/test_project/app1/modules/tortoise/dao.py`

- 状态：新增，改动 +52 / -0

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Sql, Select, Insert, Update, Delete

from src.test_project.app1.modules.tortoise.model import User, UserDTO, UserVO


# 函数装饰器
@Select('select * from {user}').fill(user=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...


# 函数调用
async def get_user_by_name(name: str) -> list[UserVO]:
    return await (
        Select('select * from {user} where name={name}')
        .fill(user=User.Meta.table)
        .execute(list[UserVO], name=name)
    )


async def count_user() -> int:
    _, rows = await (
        Sql('select count(*) as cnt from {table}')
        .fill(table=User.Meta.table)
        .execute()
    )
    return rows[0]['cnt']


@Injectable
class UserDao:

    # 方法装饰器
    @Insert("""
    insert into {table} (name,age) values({user.name}, {user.age})
    """).fill(table=User.Meta.table)
    async def create(self, user: UserDTO) -> int: ...

    @Update('update {table} set age={user.age} where name={user.name}').fill(
        table=User.Meta.table
    )
    async def update_age(self, user: UserDTO) -> int: ...

    async def delete_by_name(self, name: str) -> int:
        return await (
            Delete('delete from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(name=name)
        )

    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...
```

#### `tests/src/test_project/app1/modules/tortoise/model.py`

- 状态：重命名（由 `tests/src/test_project/app1/modules/tortoise_utils/model.py` 重命名），改动 +2 / -13

```python
from pydantic import BaseModel
from tortoise import Model, fields


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    age = fields.IntField()

    class Meta:
        table = 'user'


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(UserVO): ...
```

#### `tests/src/test_project/app1/modules/tortoise/service.py`

- 状态：新增，改动 +34 / -0

```python
from fastapi_boot.core import Injectable
from .dao import (
    UserDao,
    get_all_user,
    get_user_by_name,
    count_user,
)
from .model import UserDTO, UserVO


@Injectable
class UserService:
    user_dao: UserDao

    async def get_all(self) -> list[UserVO]:
        return await get_all_user()

    async def get_by_name(self, name: str) -> list[UserVO]:
        return await get_user_by_name(name)

    async def count(self) -> int:
        return await count_user()

    async def create(self, user: UserDTO) -> int:
        return await self.user_dao.create(user)

    async def update_age(self, user: UserDTO) -> int:
        return await self.user_dao.update_age(user)

    async def delete_by_name(self, name: str) -> int:
        return await self.user_dao.delete_by_name(name)

    async def clear(self) -> int:
        return await self.user_dao.clear()
```

#### `tests/src/test_project/app1/modules/tortoise_utils/dao.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -40

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select, Insert, Delete

from src.test_project.app1.modules.tortoise_utils.model import User, UserDTO, UserVO


# 函数装饰器
@Select('select * from {user}').fill(user=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...


# 函数调用


async def get_user_by_name(name: str):
    return (
        await Select('select * from {user} where name={name}')
        .fill(user=User.Meta.table)
        .execute(list[UserVO], name=name)
    )


@Injectable
class UserDao:

    # 方法装饰器
    @Insert("""
    insert into {table} (name,age) values({user.name}, {user.age})
    """).fill(table=User.Meta.table)
    async def create(self, user: UserDTO): ...

    async def delete_by_name(self, name: str):
        return await (
            Delete('delete from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(name=name)
        )

    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self): ...
```

#### `tests/src/test_project/app1/modules/tortoise_utils/service.py`

- 状态：删除（以下为删除前完整内容），改动 +0 / -27

```python
from fastapi_boot.core import Injectable
from .dao import (
    UserDao,
    get_all_user,
    get_user_by_name,
)
from .model import UserDTO


@Injectable
class UserService:
    user_dao: UserDao

    async def get_all(self):
        return await get_all_user()

    async def get_by_name(self, name: str):
        return await get_user_by_name(name)

    async def create(self, user: UserDTO):
        return await self.user_dao.create(user)

    async def delete_by_name(self, name: str):
        return await self.user_dao.delete_by_name(name)

    async def clear(self):
        return await self.user_dao.clear()
```

#### `tests/src/test_project/app2/demo/controller.py`

- 状态：修改，改动 +6 / -4

```python
from fastapi_boot.core import Controller, Get
from src.test_project.shared import BaseResp


@Controller('/hello', tags=['子应用'])
class SubAppController:
    @Get(response_model=BaseResp[str])
    def hello(self):
        """app2 子应用接口"""
        return BaseResp(data='world from subapp2')
```

#### `tests/src/test_project/app2/demo/model.py`

- 状态：新增，改动 +21 / -0

```python
from pydantic import BaseModel


class User(BaseModel):
    id: str
    name: str
    gender: str
    position: str
    department: str
    level: int


def make_user(user_id: str, position: str) -> User:
    return User(
        id=user_id,
        name='张三',
        gender='男',
        position=position,
        department='平台研发',
        level=1,
    )
```

#### `tests/src/test_project/app2/main.py`

- 状态：修改，改动 +12 / -36

```python
from typing import Annotated

from fastapi import FastAPI, Path

from fastapi_boot.core import provide_app
from src.test_project.shared import BaseResp
from .demo.controller import SubAppController
from .demo.model import User, make_user
from .mcp.tools import register_mcp_tools

app = FastAPI()
# 显式传入自定义 FastMCP 实例，演示与原生 @mcp.tool 共用
mcp = app.mcp()
provide_app(app=app, controllers=[SubAppController], mcp=mcp)


@app.get('/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])
def get_user(
    user_id: Annotated[str, Path()], position: str
) -> BaseResp[User]:
    """查询用户信息"""
    return BaseResp.ok(data=make_user(user_id, position))


register_mcp_tools(app, mcp)
```

#### `tests/src/test_project/app2/mcp/tools.py`

- 状态：新增，改动 +17 / -0

```python
from typing import Annotated

from fastapi import FastAPI, Path
from fastmcp import FastMCP

from src.test_project.shared import BaseResp
from src.test_project.app2.demo.model import User, make_user


def register_mcp_tools(app: FastAPI, mcp: FastMCP) -> None:
    @mcp.tool
    @app.get('/mcp/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])
    def get_user(
        user_id: Annotated[str, Path()], position: str
    ) -> BaseResp[User]:
        """MCP 查询用户信息"""
        return BaseResp.ok(data=make_user(user_id, position))
```

#### `tests/src/test_project/event.py`

- 状态：修改，改动 +6 / -13

```python
from src.test_project.app1.config import TortoiseConfig

from tortoise.contrib.fastapi import RegisterTortoise

lifespan = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules=dict(models=TortoiseConfig.modules),
    generate_schemas=True,
)
```

#### `tests/src/test_project/shared.py`

- 状态：修改，改动 +16 / -0

```python
from typing import Generic, TypeVar
from pydantic import BaseModel

T = TypeVar('T')


class BaseResp(BaseModel, Generic[T]):
    code: int = 200
    msg: str = '请求成功'
    data: T | None = None

    @classmethod
    def ok(cls, msg: str = '请求成功', data: T | None = None) -> 'BaseResp[T]':
        return cls(msg=msg, data=data)


class MiddlewareCounter:
    count = 0
```

#### `tests/src/tortoise_demo/main.py`

- 状态：新增，改动 +27 / -0

```python
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from tortoise.contrib.fastapi import RegisterTortoise

from fastapi_boot.core import provide_app
from src.config import TortoiseConfig
from src.controller import UserController

_register = RegisterTortoise(
    db_url=TortoiseConfig.db_url,
    modules={'models': TortoiseConfig.modules},
    generate_schemas=True,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with _register:
        yield


app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])

if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

#### `tests/src/tortoise_demo/src/__init__.py`

- 状态：新增，改动 +1 / -0

```python
# 示例源码包
```

#### `tests/src/tortoise_demo/src/config.py`

- 状态：新增，改动 +6 / -0

```python
from typing import Final


class TortoiseConfig:
    db_url: Final[str] = 'sqlite://db.sqlite3'
    modules: Final[list[str]] = ['src.model']
```

#### `tests/src/tortoise_demo/src/controller.py`

- 状态：新增，改动 +21 / -0

```python
from fastapi_boot.core import Controller, Get, Post
from src.schema import UserDTO, UserVO
from src.service import UserService


@Controller('/user')
class UserController:
    service: UserService

    # 静态路径写在动态路径之前
    @Get('/adults')
    async def adults(self) -> list[UserVO]:
        return await self.service.older_than(18)

    @Get('/{user_id}')
    async def get_user(self, user_id: int) -> UserVO:
        return await self.service.get_by_id(user_id)

    @Post()
    async def create(self, dto: UserDTO) -> int:
        return await self.service.create(dto)
```

#### `tests/src/tortoise_demo/src/dao.py`

- 状态：新增，改动 +45 / -0

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Insert, Select, Update
from src.model import User
from src.schema import UserDTO, UserVO

# 三种写法都在本文件：
#   写法一：装饰 DAO 方法，见下方 UserDao 的装饰方法（配合 @Injectable 注入到 Service，推荐）
#   写法二：顶层函数装饰器，见下方 query_older_than（普通函数同样可用，只是没有 self）
#   写法三：直接调用（非装饰器），见下方 UserDao.find_by_name


# 写法二：顶层函数装饰器
@Select('select * from {table} where age>{age}').fill(table=User.Meta.table)
async def query_older_than(age: int) -> list[UserVO]: ...


# 写法一：装饰 DAO 方法
@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...

    @Select('select * from {table} where age>{age}').fill(table=User.Meta.table)
    async def older_than(self, age: int) -> list[UserVO]: ...

    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(
        table=User.Meta.table
    )
    async def create(self, dto: UserDTO) -> int: ...

    @Update('update {table} set age={dto.age} where name={dto.name}').fill(
        table=User.Meta.table
    )
    async def update_age(self, dto: UserDTO) -> int: ...

    @Delete('delete from {table} where name={name}').fill(table=User.Meta.table)
    async def delete_by_name(self, name: str) -> int: ...

    # 写法三：直接调用（非装饰器），execute(期望类型, 参数...)
    async def find_by_name(self, name: str) -> UserVO:
        return await (
            Select('select * from {table} where name={name}')
            .fill(table=User.Meta.table)
            .execute(UserVO, name=name)
        )
```

#### `tests/src/tortoise_demo/src/model.py`

- 状态：新增，改动 +10 / -0

```python
from tortoise import Model, fields


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    age = fields.IntField()

    class Meta:
        table = 'user'
```

#### `tests/src/tortoise_demo/src/schema.py`

- 状态：新增，改动 +12 / -0

```python
from pydantic import BaseModel


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(BaseModel):
    name: str
    age: int
```

#### `tests/src/tortoise_demo/src/service.py`

- 状态：新增，改动 +17 / -0

```python
from fastapi_boot.core import Injectable
from src.dao import UserDao
from src.schema import UserDTO, UserVO


@Injectable
class UserService:
    dao: UserDao

    async def get_by_id(self, id: int) -> UserVO:
        return await self.dao.get_by_id(id)

    async def older_than(self, age: int) -> list[UserVO]:
        return await self.dao.older_than(age)

    async def create(self, dto: UserDTO) -> int:
        return await self.dao.create(dto)
```

### 4.3 文档内容（website/docs/）

#### `website/docs/en/api/application/provide-app.md`

- 状态：新增，改动 +102 / -0

````markdown
# provide_app

Creates and assembles the `FastAPI` instance — the single mounting entry point for views and MCP tools.

## Signature

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

## Parameters

| Parameter     | Type                          | Default | Description                                                                                  |
| ------------- | ----------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None`             | `None`  | An existing `FastAPI`; a new one is created when omitted. When provided, only mounting happens |
| `controllers` | `list[Any]`                   | `[]`    | Controller classes and top-level function views; anything not listed is not mounted          |
| `mcp`         | `FastMCP \| None`             | `None`  | Existing `FastMCP` (usually from `app.mcp()`); lazily created on the first `MCPTool` when omitted |

## Return value

A standard `fastapi.FastAPI` instance.

## Example

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# Create a new app
app = provide_app(controllers=[UserController])

# Or pass an instance with lifespan / exception handlers already configured
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

### MCP tools

```python
from fastapi import FastAPI
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()  # Order: MCPTool is the outer decorator
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# Without mcp: created lazily on the first MCPTool, default endpoint /mcp
app = provide_app(controllers=[BookController])

# Or pass an explicit FastMCP instance with a custom path
app = FastAPI()
mcp = app.mcp('/assistant')
provide_app(app=app, controllers=[BookController], mcp=mcp)
```

See [MCP tools](/en/guide/mcp) for the full guide.

### Chained Controller functions and multi-app reuse

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# Chained Controller functions must be listed in controllers too
app1 = provide_app(controllers=[top_level_fbv2])

# The same Controller or top-level function can be mounted on multiple apps
app2 = provide_app(controllers=[top_level_fbv2])
```

## How it works

- **Collect declarations first**: decoration never touches a `FastAPI` instance directly; it records configuration and registers tasks:
  - `@Controller(...)` on a class resolves route records in the class and nested `@Prefix` blocks, creates the controller instance and registers an `include_router` task;
  - top-level `@Get` and friends register a `mount_to(app)` task;
  - chained `@Controller(...).get(...)` on a function attaches the route record to that `Controller` and registers an `include_router` task for the function;
  - `@MCPTool()` only marks the route record and registers an MCP registration task.
- **`provide_app` mounts everything**: when `app` is omitted it creates a standard `FastAPI()`; when provided it only mounts onto it and never replaces it. It then iterates `controllers` and emits the registered tasks by object id, mounting routes, `use_dep` dependencies/middleware and MCP tools in one pass. Class views are instantiated and endpoints wrapped with dependencies/middleware; top-level functions mount directly on the app; chained `Controller` functions mount through their `Controller`'s `include_router`. Views not listed in `controllers` are never emitted.
- **Lazy MCP creation**: when an MCP registration task runs and no `mcp` was passed explicitly, it calls `app.mcp()` to create a FastMCP instance with the default `/mcp` endpoint; later tools in the same app reuse that instance, and nothing is created when there is no `@MCPTool`. An explicitly passed `mcp` is used as-is and never auto-created.
- **Multi-app reuse**: tasks are registered per controller/function object, so the same Controller class or top-level function passed to multiple `provide_app` calls is mounted on each app.

## Notes

- `controllers` is explicit registration, not auto-scanning; listed classes/functions must have been imported or they will not be mounted.
- When no `mcp` is passed explicitly, multiple `MCPTool` decorators in one app share one auto-created FastMCP instance and the same `/mcp` endpoint.
- The same Controller class or top-level function can be passed to multiple apps; routes are mounted on each.
- Functions decorated with chained `@Controller(...).get(...)` must also be listed in `controllers`, otherwise their `Controller` is not included.
- `provide_app` never replaces the passed `app` or alters its existing lifespan, exception handlers, CORS, etc.; it only appends routes/middleware/tools.
- When combining `@MCPTool()` with a route decorator, `MCPTool` must be the outer decorator (the inner one records the route first).
````

#### `website/docs/en/api/controller/controller.md`

- 状态：新增，改动 +88 / -0

````markdown
# Controller

Declares a group of routes. It extends `fastapi.APIRouter` and can decorate a class (multi-endpoint views) or a single top-level function via chained `.get(...)`.

## Signature

```python
Controller(
    prefix: str = '',
    *,
    tags=None,
    dependencies=None,
    default_response_class=Default(JSONResponse),
    responses=None,
    callbacks=None,
    routes=None,
    redirect_slashes=True,
    default=None,
    dependency_overrides_provider=None,
    route_class=APIRoute,
    on_startup=None,
    on_shutdown=None,
    lifespan=None,
    deprecated=None,
    include_in_schema=True,
    generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True,
    max_body_size=None,
    form_limits=None,
)
```

Beyond the parameters below, all other `APIRouter` parameters are passed through unchanged.

## Parameters

| Parameter                  | Type                                     | Default                         | Description                                                                                |
| -------------------------- | ---------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------ |
| `prefix`                   | `str`                                    | `''`                            | Path prefix; must not end with `/` (Starlette rejects it) — see [path assembly rules](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases) |
| `tags`                     | `list[str \| Enum] \| None`             | `None`                          | OpenAPI tags for the group                                                                 |
| `dependencies`             | `Sequence[Depends] \| None`              | `None`                          | Native FastAPI dependencies for the group                                                  |
| `default_response_class`   | `type[Response]`                         | `Default(JSONResponse)`         | Default response class                                                                     |
| `responses`                | `dict[int \| str, dict] \| None`        | `None`                          | Additional response declarations                                                           |
| `deprecated`               | `bool \| None`                           | `None`                          | Mark the group deprecated                                                                  |
| `include_in_schema`        | `bool`                                   | `True`                          | Visible in API docs                                                                        |
| `redirect_slashes`         | `bool`                                   | `True`                          | Auto slash redirect                                                                        |
| `strict_content_type`      | `bool \| DefaultPlaceholder`             | `Default(True)`                 | Strict Content-Type validation; `Default` inherits                                         |
| `max_body_size`            | `int \| None`                            | `None`                          | Body cap in bytes; `None` inherits/unlimited                                               |
| `form_limits`              | `Any`                                    | `None`                          | Form limits dict: `max_fields` / `max_files` / `max_part_size`                             |

Instance methods (`.get`, `.post`, `.api_route`, etc.) accept the same parameters as FastAPI route decorators, plus `route_class_override`.

## Return value

- When decorating a class: the **original class**; its methods and `@Prefix` blocks are recursively parsed, an instance is created and mounting tasks are registered.
- In chained use: a function decorator; after decoration it returns the **original function**.

In both cases the class or function must be passed to `provide_app(controllers=[...])` to mount on the app.

## Example

```python
from fastapi_boot.core import Controller, Get

# Decorate a class (multiple endpoints)
@Controller('/user', tags=['users'])
class UserController:
    service: UserService    # attribute injection

    @Get('/all')
    async def get_all(self):
        ...

# Decorate a single function (chained FBV)
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

## Implementation principle

When decorating a class, `@Controller` immediately walks its members: route methods are recorded as mount tasks, nested `@Prefix` classes are processed recursively, and attribute injection, `use_dep` and middleware declarations are registered on the instance; actual route registration is deferred until `provide_app(controllers=[...])`. The chained form `@Controller('/api').get(...)` registers the function on the Controller instance at decoration time, and `provide_app` mounts it together.

## Notes

- Decorating a class recursively scans its methods and `@Prefix` blocks, creates an instance and mounts the routes; `provide_app` then adds them to the app.
- A `prefix` ending in `/` is rejected by FastAPI.
- Class views support `use_dep`, `use_http_middleware` and attribute injection; chained FBVs are plain functions without class-level capabilities.
````

#### `website/docs/en/api/controller/prefix.md`

- 状态：新增，改动 +101 / -0

````markdown
# Prefix

Class decorator that divides a `Controller` into isolation blocks, nestable at any depth.

## Signature

```python
Prefix(prefix: str = '')
```

## Parameters

| Parameter | Type  | Default | Description                                                                                  |
| --------- | ----- | ------- | -------------------------------------------------------------------------------------------- |
| `prefix`  | `str` | `''`    | Common path prefix for the block; empty string only isolates configuration without adding a path |

## Return value

A class decorator returning the **original class**; the prefix is recorded so `Controller` can concatenate paths and separate configuration layers during parsing.

## Example

### Basic nesting

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

The final path is `/admin/v1/ping`.

### Layer-isolated configuration

Every block decorated by `@Prefix` is an **independent class**: `use_dep`, middleware and attribute injection collect only the members declared on that layer. Inner and outer layers do not affect each other and configuration is not inherited across layers; inner layers cannot read outer Controller attributes and must redeclare what they need.

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep, Injectable


@Injectable
class GreetingService:
    def greet(self, name: str) -> str:
        return f'hello {name}'


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)
    svc: GreetingService        # attribute injection: annotation only, no value

    @Get('/bar1')
    def fn1(self):
        return {'p': self.p, 'greet': self.svc.greet('outer')}

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # independently declared inside the inner layer
        svc: GreetingService   # must be redeclared here, otherwise unavailable

        @Get('/bar2')
        def fn2(self):
            return {'p': self.p, 'greet': self.svc.greet('inner')}
```

## Path assembly rules and verified edge cases

The matrix below was verified against **FastAPI 0.169.1** with the current implementation using `TestClient` (real requests).

| Controller prefix      | Prefix | endpoint | Verified final path              | Result |
| ---------------------- | ------ | -------- | -------------------------------- | ------ |
| `/foo`                 | none   | `/all`   | `/foo/all`                       | OK     |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`                | OK     |
| `/foo`                 | `''` (isolation only) | `/ping` | `/foo/ping`             | OK     |
| `/user`                | none   | `''`     | `/user` (`/user/` also reachable) | OK     |
| `/api/v1`             | none   | `/ping`  | `/api/v1/ping`                   | OK     |
| `/a/b`                 | `/c`   | `/ping`  | `/a/b/c/ping`                    | OK     |
| `''` (empty)           | `/v1`  | `/ping`  | `/v1/ping`                       | OK     |
| `''` (empty)           | none   | `/ping`  | `/ping`                          | OK     |
| `/foo`                 | `/admin/v1` | `/ping` | `/foo/admin/v1/ping` | OK |
| `''` (empty)           | none   | `''`     | —                                | rejected by FastAPI: prefix and path cannot both be empty |
| ends with `/`          | —      | —        | error when constructing Controller | rejected by Starlette |

**Deep hierarchies**: use nested `@Prefix('/v1')` blocks when each layer needs its own dependencies or middleware; a no-arg `@Prefix()` only provides configuration isolation without adding a path segment.

## Notes

- Paths concatenate directly: the final path is `/admin/v1/ping`.
- `use_dep`, middleware and attribute injection are scoped to the layer where declared; inner layers cannot access outer Controller attributes and must redeclare them (see [Layer-isolated configuration](#layer-isolated-configuration)).
- A no-arg `@Prefix()` only isolates dependencies/middleware/injection without adding a path.
- A Controller `prefix` ending in `/` makes Controller construction fail (rejected by Starlette).
- An empty Controller prefix (`''`) combined with an empty endpoint path (`''`) is rejected by FastAPI: prefix and path cannot both be empty.
- Duplicate `url + method` declarations keep the first registered route active, and layer middleware stacks on all duplicate routes; avoid them.
````

#### `website/docs/en/api/di/bean.md`

- 状态：新增，改动 +123 / -0

````markdown
# Bean

Registers a factory function's return value as a bean; suited to third-party classes, complex construction and multiple implementations.

## Signature

```python
Bean(func)                 # register return value by annotation type
Bean(name)(func)           # register by type + name
```

## Parameters

| Parameter       | Type                    | Description                                                                                    |
| --------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `func_or_name`  | `Callable \| str`       | Pass a function to register by its return annotation; pass a string to get a function decorator |

## Return value

- `Bean(func)`: returns the original function `func`.
- `Bean(name)(func)`: a function decorator returning the original function after application.

At registration, factory parameters are injected, the function is called immediately, and the return value is registered by its **return type annotation**.

## Usage

### Registering a bean

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### Factory parameter injection

Factory parameters are resolved from the container; annotate a parameter as `Annotated[T, name]` to resolve by type + name. Dependencies must be registered first:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('Three Kingdoms')
def sanguo() -> Book:
    return Book('Three Kingdoms')


@Bean('Water Margin')
def shuihu() -> Book:
    return Book('Water Margin')


@Bean('Collection')
def all_books(
    b1: Annotated[Book, 'Three Kingdoms'],
    b2: Annotated[Book, 'Water Margin'],
) -> list[Book]:
    return [b1, b2]


@Injectable
class Library:
    books: Annotated[list[Book], 'Collection']
```

### Injecting into a Controller

A registered bean can be injected into an annotation-only attribute of an `@Injectable` class or a `@Controller`; read it via `self` in endpoints:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable, provide_app


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class AdminService:
    admin: Annotated[User, 'admin']


@Controller('/user')
class UserController:
    service: AdminService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name}


app = provide_app(controllers=[UserController])
```

## How it works

- At decoration time (module import), the container resolves the factory function's parameters, then the factory is called immediately.
- The return value is registered in the global container by its **return type annotation**: by type without a name, or by type + name when a name is passed.
- Re-registering the same type (or type + name) logs a warning and **replaces** the old instance; the container is a process-wide singleton shared across sub-apps.
- A missing dependency at any step raises `InjectFailException` immediately (fast failure at import time).

## Notes

- A return type annotation is mandatory or decoration raises `AssertionError`.
- Like `Injectable`, factory parameters are injected from the global container; `*args` / `**kwargs` are ignored.
- Dependencies must be registered first (import order is dependency order); see the [Injectable API](/en/api/di/injectable#notes).
````

#### `website/docs/en/api/di/inject.md`

- 状态：新增，改动 +60 / -0

````markdown
# inject

Retrieves a registered bean from the global container.

## Signature

```python
inject(tp: type[T], name: str | None = None) -> T
```

## Parameters

| Parameter | Type             | Default | Description                                                                              |
| --------- | ---------------- | ------- | ---------------------------------------------------------------------------------------- |
| `tp`      | `type[T]`        | —       | Target type, matching the type used at `Injectable` / `Bean` registration                |
| `name`    | `str \| None`    | `None`  | Named bean name; matches beans registered via `Annotated[T, name]`                       |

## Return value

The singleton instance of that type (or type + name), typed as `T`. Raises `InjectFailException` when missing.

## Usage

### By type

```python
from fastapi_boot.core import inject

service = inject(UserService)
```

### By type + name

```python
admin = inject(User, 'admin')
```

### In plain functions, scripts and tests

`inject` does not depend on request context and can be called directly in plain functions, scripts and tests:

```python
from fastapi_boot.core import inject


def build_report():
    service = inject(UserService)
    return service.list_users()
```

An unregistered type or name raises `InjectFailException`.

## Implementation principle

The container is a process-wide `{key: instance}` registry: the key is the type for type-based registration, or `type + name` for named registration. `Injectable` / `Bean` write instances into the registry at import time; `inject` simply looks up the same key and returns the instance, raising `InjectFailException` immediately when missing without lazy creation or auto-wiring.

## Notes

- The container is process-wide and shared across sub-apps; named lookup matches `Annotated[T, name]` or the registered name.
- An unregistered type or name raises `InjectFailException`.
````

#### `website/docs/en/api/di/injectable.md`

- 状态：新增，改动 +105 / -0

````markdown
# Injectable

Registers a class instance as a bean; the singleton is created at decoration time.

## Signature

```python
Injectable(cls)            # register by type
Injectable(name)(cls)      # register by type + name
```

## Parameters

| Parameter         | Type             | Description                                                                                  |
| ----------------- | ---------------- | -------------------------------------------------------------------------------------------- |
| `class_or_name`   | `type \| str`   | Pass a class to register by type; pass a string to get a class decorator registering type + name |

## Return value

- `Injectable(cls)`: returns the original class `cls`.
- `Injectable(name)(cls)`: a class decorator that returns the original class after application.

The instance is created immediately at decoration time: constructor parameters and annotation-only class attributes are injected from the container, then stored in the process-wide container.

## Usage

### Registering a bean

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### Constructor injection

When `UserService` is decorated, its `repo` parameter is resolved by type and passed in; `UserRepo` must be registered first:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserRepo:
    def all(self):
        return [{'name': 'Alice'}]


@Injectable
class UserService:
    def __init__(self, repo: UserRepo):
        self.repo = repo

    def list_users(self):
        return self.repo.all()
```

### Injecting into a Controller and using it in an endpoint

Annotation-only attributes (no assignment) of a `@Controller` class are injected; read them via `self.service` in endpoints:

```python
from fastapi_boot.core import Controller, Get, Injectable, provide_app


@Injectable
class UserService:
    def list_users(self):
        return [{'name': 'Alice'}]


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def list_users(self):
        return self.service.list_users()


app = provide_app(controllers=[UserController])
```

To inject by name (multiple implementations of one type), use `Annotated[UserService, 'name']`; see [Dependency injection](/en/guide/dependency-injection).

## How it works

Everything happens at **import time**, in three steps:

1. **Resolve dependencies**: read the constructor parameters and look each up in the container by type; parameters annotated as `Annotated[T, name]` are looked up by type + name.
2. **Create the instance**: construct the class with the resolved dependencies. For `@Injectable`, fields that are annotated but never assigned are then injected one by one onto the instance after construction.
3. **Register and share**: store the instance in the global container under the type (or type + name), so later `inject()` calls and other beans' constructor parameters receive the same instance.

If a dependency is missing at any step, `InjectFailException` is raised immediately — failures surface fast at import time, not on the first request.

The container is a **process-wide global singleton** shared by all apps mounted via `app.mount`, so cross-sub-app injection works (see [Sub-applications](/en/guide/subapp)); re-registering the same type (or type + name) logs a warning and **replaces** the old instance.

## Notes

- **Only the current class is scanned.** Subclasses do not inherit parent dependencies, `use_dep` or middleware; redeclare when needed.
- **Import order is dependency order.** Dependencies must be registered first; modules never imported contribute no beans. Ensure business modules are imported before `provide_app` (listing them in `controllers` guarantees this).
- Attribute injection applies only to attributes with an annotation and **no class-level value**; an assignment such as `repo: UserRepo = None` means "keep my value, skip injection".
- `@Bean` factory parameters are resolved by the container as well (see [Bean API](/en/api/di/bean)).
````

#### `website/docs/en/api/di/use-dep.md`

- 状态：新增，改动 +109 / -0

````markdown
# use_dep

Declares a per-request dependency as a class attribute; the result is written to `self.<attribute name>` at request time.

## Signature

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

## Parameters

| Parameter          | Type                                                                           | Default | Description                                                                                          |
| ------------------ | ------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------- |
| `dependency`       | `Callable \| None`                                                             | —       | Dependency function; internally `Depends(dependency)`, parameters resolved by FastAPI              |
| `use_cache`        | `bool`                                                                         | `True`  | Reuse within one request, aligned with FastAPI                                                       |
| `scope`            | `'function' \| 'request' \| 'lifespan' \| None`                               | `None`  | yield lifecycle; `None` = FastAPI default; `lifespan` requires `use_cache=True`                     |
| `max_concurrency`  | `int \| None`                                                                  | `None`  | Max concurrent calls; shared by the same `use_dep` object across the layer's routes                 |

## Return value

Returns a `Depends` placeholder (typed as `T`) meant to be used only as a class attribute; at request time the framework resolves it and assigns the result to the instance attribute. It cannot be called inside a regular function body to fetch a value.

## Usage

### Basic usage

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

### yield dependencies and scope

`scope` controls the lifecycle of a yield dependency: `function` / `request` / `lifespan`; `None` keeps the FastAPI default, and `lifespan` requires `use_cache=True`.

```python
from fastapi_boot.core import Controller, Get, use_dep


def get_db():
    resource = ...
    try:
        yield resource
    finally:
        ...  # release the resource


@Controller('/user')
class UserController:
    db = use_dep(get_db, scope='request')

    @Get('/')
    def list_users(self):
        return self.db
```

### max_concurrency

`max_concurrency` caps concurrent executions of the dependency; the same `use_dep` object shares the limit across all routes of the layer:

```python
from fastapi_boot.core import Controller, Get, use_dep


def load_report():
    ...


@Controller('/report')
class ReportController:
    data = use_dep(load_report, max_concurrency=5)

    @Get('/')
    def read(self):
        return self.data
```

### HTTP and WebSocket

Works for both HTTP and WebSocket routes; exceptions raised by the dependency (e.g. `HTTPException`) fail the request before the endpoint runs, exactly like native `Depends`.

## How it works

`use_dep(...)` returns a `Depends` placeholder; declaring it as a class attribute does not run the dependency function. At request time the framework resolves the `Depends` attached to each endpoint of the layer and writes the result to `self.<attribute name>`, so every request gets its own value without leaking across `await` or concurrent requests.

## Notes

- Equivalent to native `Depends` on every endpoint of this layer: validation, exceptions, caching, `yield` cleanup and concurrency behavior are identical — the result is read via `self.<name>`.
- It cannot be called inside a regular function body to fetch a value.
- MCP difference: parameterless deps are additionally dual-registered with FastMCP `Depends` and run on MCP calls; parameterized deps are not dual-registered and degrade to plain tool inputs. See the [MCPTool API](/en/api/mcp/mcp-tool#notes) and [MCP dependency behavior](/en/guide/mcp#how-use_dep-dependencies-behave-on-mcp).
````

#### `website/docs/en/api/index.md`

- 状态：修改，改动 +24 / -442

````markdown
# All API

This is the category index of every public API in `fastapi_boot.core` and `fastapi_boot.tortoise_utils`. Each API has its own page as a complete reference with the **signature, parameter table, return value, usage examples, implementation principle and notes**; quick-start flows and scenario examples live in the guide pages.

## Exports

```python
from fastapi_boot.core import (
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
    # MCP
    MCPTool,
)

# Tortoise helpers
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete
```

> Internal modules (`core/routing.py`, `core/model.py`, `core/const.py`, `core/DI.py`, etc.) are not part of the public API contract and may change across versions; do not depend on them directly.

## App

- [provide_app](/en/api/application/provide-app): creates and assembles the `FastAPI` instance; single entry for views and MCP tools.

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

- [MCPTool](/en/api/mcp/mcp-tool): register an HTTP route as an MCP tool.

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
````

#### `website/docs/en/api/mcp/mcp-tool.md`

- 状态：新增，改动 +177 / -0

````markdown
# MCPTool

Decorator factory that registers a Controller HTTP route as an MCP tool. Requires `fastapi-boot[mcp]`. See the [MCP Tools guide](/en/guide/mcp) for a quick start.

## Signature

```python
MCPTool(
    name: str | None = None,
    *,
    version: str | int | None = None,
    title: str | None = None,
    description: str | None = None,
    icons: list[mcp_types.Icon] | None = None,
    tags: set[str] | None = None,
    output_schema: dict[str, Any] | EllipsisType | None = ...,
    annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    app: AppConfig | dict[str, Any] | bool | None = None,
    task: bool | TaskConfig | None = None,
    timeout: float | None = None,
    auth: AuthCheck | list[AuthCheck] | None = None,
    run_in_thread: bool = True,
)
```

All other parameters map one-to-one to FastMCP `tool()` keyword arguments.

## Parameters

| Parameter       | Type                                             | Default | Description                                                          |
| --------------- | ------------------------------------------------ | ------- | -------------------------------------------------------------------- |
| `name`          | `str \| None` (positional)                       | `None`  | Tool name; defaults to the function name                             |
| `version`       | `str \| int \| None`                             | `None`  | Tool version                                                         |
| `title`         | `str \| None`                                    | `None`  | Tool title                                                           |
| `description`   | `str \| None`                                    | `None`  | Tool description; the function docstring is used when omitted       |
| `icons`         | `list[mcp_types.Icon] \| None`                  | `None`  | Icons                                                                 |
| `tags`          | `set[str] \| None`                               | `None`  | Tags                                                                 |
| `output_schema` | `dict \| Ellipsis \| None`                       | `...`   | Output schema; `...` auto-generates                                  |
| `annotations`   | `ToolAnnotations \| dict \| None`               | `None`  | MCP annotations                                                       |
| `meta`          | `dict[str, Any] \| None`                         | `None`  | Custom metadata                                                       |
| `app`           | `AppConfig \| dict \| bool \| None`              | `None`  | App configuration                                                    |
| `task`          | `bool \| TaskConfig \| None`                     | `None`  | Task configuration                                                    |
| `timeout`       | `float \| None`                                  | `None`  | Timeout in seconds                                                    |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`          | `None`  | Authorization checks                                                  |
| `run_in_thread` | `bool`                                           | `True`  | Run sync functions in a thread                                       |

## Return value

A route decorator returning the **original function** and marking `is_mcp_tool` on the route record; MCP registration is deferred to `provide_app`. It must be called with parentheses and sit **outside** the HTTP route decorator.

## Example

```python
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# Top-level form 1: chained decorator; path = Controller prefix + .get path
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# Top-level form 2: bare @Get with no Controller prefix; the path is the decorator argument
@MCPTool()
@Get('/bare')
def bare_top(q: str):
    ...


app = provide_app(controllers=[BookController, get_book, bare_top])
```

The three forms map to `/book/cnt`, `/mcp1/get`, and `/bare`; both top-level functions must be listed explicitly in `provide_app(controllers=[...])`. See [declaration forms and final paths](#declaration-forms-and-final-paths) below for the full path and endpoint table, and the [guide](/en/guide/mcp#top-level-functions-chained-and-bare-routes) for a quick start.

## How it works

- The decorator marks `is_mcp_tool` on the route record `EndpointRouteRecord` and stores `mcp_tool_params`, returning the original function; class methods are collected when the Controller is resolved, while chained single routes and top-level functions are registered at decoration time — actual registration is deferred to `provide_app`.
- When `provide_app`'s `mcp` is `None`, the first tool registration lazily calls `app.mcp()` to create a FastMCP instance and mount the default `/mcp` endpoint; all tools in the app share that instance, and nothing is created when there are no tools. An explicitly passed `mcp` is used as-is and never auto-created.
- MCP calls do **not** go through FastAPI dependency resolution — an inherent boundary of the official integration ([docs](https://fastapi.tiangolo.com/tutorial/mcp/): global dependencies don't apply to MCP tools either).
- Before registering with FastMCP, the framework adapts the endpoint signature: for FastAPI `Depends` inside `Annotated`, if the dependency function takes no parameters, a FastMCP `Depends` is appended so **parameterless `use_dep` is dual-registered**; parameterized dependencies cannot be dual-registered and degrade to plain tool inputs. See [how use_dep dependencies behave on MCP](#how-use_dep-dependencies-behave-on-mcp) below.

## Cases and boundaries

### Declaration forms and final paths

| Form | HTTP path | MCP endpoint | Tool name |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | function/`name` |
| Chained `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | function name |
| Bare `@Get('/bare')` top-level function | `/bare` | `/mcp` | function name |
| Sub-app `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | function name |
| Custom `app.mcp('/assistant')` | same | `/assistant` | function name |

- The tool name defaults to the function name (**without** the Controller prefix); the docstring becomes the tool description, and `description` falls back to the docstring when omitted.
- For the chained form the tool name is the function name, and the HTTP path joins the Controller prefix with the decorator path; `.post()`, `.put()`, `.delete()`, `.api_route()` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** to run mounting and registration at startup; class methods are collected with the Controller automatically.
- **WebSocket routes are never registered as tools**: stacking `@MCPTool()` on a `@WS()` method or `.websocket(...)` only emits an `invalid MCP decorator usage` startup warning; the WebSocket route still works and other HTTP tools in the class are unaffected. Invalid placement (a non-route function, etc.) warns the same way and registers nothing.
- **Decorator order matters**: `@MCPTool()` must sit above `@Get()` / `@Post()`; reversing it emits an `invalid MCP decorator usage` warning and registers nothing.

### How use_dep dependencies behave on MCP

MCP calls do **not** go through FastAPI dependency resolution — an inherent boundary of the official integration ([docs](https://fastapi.tiangolo.com/tutorial/mcp/): global dependencies don't apply to MCP tools either).

**Parameterless dependencies** are dual-registered on the FastAPI and FastMCP sides: they run on MCP calls and their result is injected into `self.config`, without appearing as tool inputs:

```python
def get_default_config() -> dict:
    return {'a': 1}


@Controller('/book')
class BookController:
    config = use_dep(get_default_config)

    @MCPTool()
    @Get('/cnt')
    async def get_cnt(self):
        return self.config
```

**Parameterized dependencies** (`Path()` / `Query()` / `Request`, etc.) cannot be dual-registered: the dependency does not run on direct MCP calls, and the corresponding parameter degrades to a plain client-supplied tool input:

```python
def ensure_book_exists(name: Annotated[str, Path()]) -> str:
    if not book_service.exist_book(name):
        raise HTTPException(status_code=404, detail='Book Not Found')
    return name


@Controller('/book')
class BookController:
    book_name = use_dep(ensure_book_exists)

    @MCPTool()
    @Get('/{name}')
    async def get_book(self):
        return self.book_service.get_book(self.book_name)
```

| Scenario | HTTP | MCP |
| --- | --- | --- |
| Missing book | Dependency raises `404` | Dependency not run; no check |
| Parameter source | Path `/book/{name}` | Tool input, supplied by client |
| Auth / `Request` | Resolves normally | Not applied; raw call |

See the [use_dep API](/en/api/di/use-dep) and [Shared Dependencies guide](/en/guide/common-dependency) for `use_dep` declaration, isolation and dual-registration rules.

### Error masking

FastMCP masks tool exception details by default; clients typically see only `Error calling tool '<name>'`, while the full traceback goes to server logs. Return business errors explicitly by catching inside the tool and returning a structured result.

### Custom mcp instance and endpoint

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: no setup needed. When the first `@MCPTool()` is registered, the framework lazily calls `app.mcp()`, which mounts the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created if there are no tools.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is without auto-creation; see the [MCP Tools guide: the `mcp` parameter](/en/guide/mcp#the-mcp-parameter-when-to-pass-it-explicitly) for an example.

## Notes

- HTTP routes and MCP tools share the same function declaration; endpoints without `MCPTool` are not registered.
- Must be called with parentheses and sit **outside** the HTTP route decorator; MCPTool is a decorator factory whose first positional argument is a name string only — there is no native `tool(name_or_fn)` function branch.
- When no `mcp` instance is passed, one is created automatically and shared on the same `/mcp` endpoint; an explicit instance is used as-is (see [custom mcp instance and endpoint](#custom-mcp-instance-and-endpoint)).
- Top-level functions (chained or bare `@Get`) must be listed explicitly in `provide_app(controllers=[...])`.
- MCP calls bypass FastAPI dependency resolution; parameterized `use_dep` is not dual-registered. See [how use_dep dependencies behave on MCP](#how-use_dep-dependencies-behave-on-mcp) and the [use_dep API](/en/api/di/use-dep).
- Inputs should be scalars or Pydantic models the client can provide: HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls.
- By default every tool is open to anyone who can reach the endpoint, and global `dependencies` do not apply; protect public deployments with `app.mcp(auth=...)` — see [MCP Tools guide: limitations and security](/en/guide/mcp#limitations-and-security).
````

#### `website/docs/en/api/middleware/http.md`

- 状态：新增，改动 +144 / -0

````markdown
# use_http_middleware

Declares layer-scoped HTTP middleware; it only applies to endpoints on the same layer. See the [Middleware guide](/en/guide/middleware#http-middleware) for a quick start.

## Signature

```python
use_http_middleware(
    *dispatches: Callable[[Request, Callable[[Request], Awaitable[Response]]], Any]
)
```

## Parameters

| Parameter   | Type           | Description                                                                                  |
| ----------- | -------------- | -------------------------------------------------------------------------------------------- |
| `dispatches` | Middleware fn | `async def (request, call_next)`; must be async; multiple functions accepted                |

## Return value

A placeholder meant to be used only as a class attribute (usually named `_`); the framework collects the layer's middleware records while parsing the class view. Multiple middleware form an onion model; **later arguments are outer**.

## Example

Print one line before and after `await call_next(request)` to observe the execution order:

```python
from collections.abc import Callable

from fastapi import Request
from fastapi_boot.core import (
    Controller, Get, provide_app, use_http_middleware,
)


async def mw_1(request: Request, call_next: Callable):
    print('mw1 before')
    resp = await call_next(request)  # hands off to the inner middleware / endpoint
    print('mw1 after')
    return resp


async def mw_2(request: Request, call_next: Callable):
    print('mw2 before')
    resp = await call_next(request)
    print('mw2 after')
    return resp


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(mw_1, mw_2)  # mw_2, passed later, is outer

    @Get()
    def ping(self):
        print('endpoint')
        return 'ok'


app = provide_app(controllers=[MiddlewareController])
```

After one `GET /middleware` request, the console prints:

```text
mw2 before
mw1 before
endpoint
mw1 after
mw2 after
```

## Execution order: onion model

With multiple middleware, **later arguments are outer**:

```text
request → m2 before → m1 before → endpoint → m1 after → m2 after → response
```

The middleware form an onion; each one hands control to the next layer at `await call_next(request)`:

```text
request
  └─ mw2 before        # before await: reverse registration order (later args enter first)
      └─ mw1 before
          └─ endpoint
      mw1 after        # after await: registration order (inner returns first, outer wraps up last)
  └─ mw2 after
response
```

- **Before `await`** (request inbound): later arguments run first, i.e. `mw_2 → mw_1`.
- **After `await`** (response outbound): the order reverses to `mw_1 → mw_2`, and `resp` is the response produced by the inner layer.

Keep pre-request work (auth, start-time logging) before `await`, and post-response work (logging, response wrapping) after it.

## How it works

- `use_http_middleware` returns a placeholder carrying a middleware record and is only used as a class attribute; while parsing the class view the framework collects **this layer's** records and records the `(final path, request method)` of endpoints defined directly on this layer.
- In `provide_app`, records are mounted on the app per layer: each layer with middleware registers one `app.middleware('http')` wrapper. On each request the wrapper strips `root_path`, matches `(path, method)` exactly, and passes through when nothing matches.
- On a match, `call_next` is wrapped layer by layer in argument order, so later arguments sit on the outside and form the onion model.

## Relation to native middleware

|                  | Native middleware                             | `use_http_middleware`                          |
| ---------------- | --------------------------------------------- | ---------------------------------------------- |
| Scope            | Whole app; even unmatched requests like 404 pass through | Only endpoints declared for this layer        |
| Declaration      | `app.add_middleware`                          | Class attribute                                 |
| Timing           | Needs the app first                           | Written as a class attribute; mounted in `provide_app` |

Global concerns (CORS, GZip, general access logs) go directly on the app returned by `provide_app`; the two coexist without conflict:

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## Layer scope

Middleware applies only to endpoints **defined directly on the declaring class**, with the same layer isolation as `use_dep`: middleware on the Controller layer does not intercept endpoints defined inside a nested `@Prefix` block, and middleware declared in a `@Prefix` block only intercepts endpoints defined directly in that block. Declare once per layer and pass multiple functions together. See [Middleware guide: layer scope](/en/guide/middleware#layer-scope) for a full example.

## Matching rules

Layer HTTP middleware matches by **final path + request method** exactly, regardless of which Controller owns the route. Three details:

1. **Routes with path parameters currently do not match (known limitation).** For a route like `/user/{name}`, a request to `/user/abc` does not match, and the middleware is silently skipped (the route itself works normally); static paths (e.g. `/user/all`) work.

   Workaround: use native `dependencies=[Depends(...)]` for parameterized routes, or register global middleware on the app and decide by path yourself.

2. **Duplicate `url + method` stacks both sides.** When two blocks resolve to the same path, both middleware sets execute. Keep each path + method declared in only one place.

3. **Sub-applications match on internal paths.** For sub-apps mounted via `app.mount`, the mount prefix is stripped before matching, so static paths are unaffected; the dynamic-path limitation applies equally.

> Query strings are not part of matching. WebSocket middleware works per connection, and parameterized WS routes work fine — see [use_ws_middleware](/en/api/middleware/ws#notes).

## Notes

- Applies only to endpoints declared on this layer, matched by final path and method; for global middleware use `app.add_middleware` directly.
- Dynamic paths (`{param}`) do not match; duplicate `url + method` stacks middleware. See [matching rules](#matching-rules) above.
- WebSocket middleware uses `use_ws_middleware` and wraps only the send direction; see [use_ws_middleware](/en/api/middleware/ws).
````

#### `website/docs/en/api/middleware/ws.md`

- 状态：新增，改动 +70 / -0

````markdown
# use_ws_middleware

Declares layer-scoped WebSocket middleware. See the [Middleware guide](/en/guide/middleware#websocket-middleware) for a quick start.

## Signature

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable[[WebSocket], Awaitable[None]]], Any],
    only_message: bool = False,
)
```

## Parameters

| Parameter      | Type        | Default | Description                                                                                       |
| -------------- | ----------- | ------- | ------------------------------------------------------------------------------------------------- |
| `dispatches`   | Middleware fn | —     | `async def (websocket, call_next)`; later arguments are outer                                    |
| `only_message` | `bool`      | `False` | `False`: connect/send/close events; `True`: only message sending                                  |

## Return value

A placeholder meant to be used only as a class attribute; while parsing the class view the framework collects it and wraps the WebSocket send direction. Multiple middleware form an onion model; **later arguments are outer**.

## Example

```python
from collections.abc import Callable, Coroutine

from fastapi import WebSocket
from fastapi_boot.core import (
    Controller, WS, provide_app, use_ws_middleware,
)


async def ws_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    # Entered only when the server sends a message; accept / close pass through
    await call_next(websocket)


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)


app = provide_app(controllers=[ChatController])
```

## How it works

- `use_ws_middleware` returns a placeholder carrying a WS middleware record and is only used as a class attribute; while parsing the class view the framework collects **this layer's** records.
- When connection handling enters an endpoint on this layer, the framework wraps `websocket.send` layer by layer; multiple middleware still have later arguments on the outside, running pre-send logic before `await call_next(websocket)` and post-send logic after it.
- With `only_message=True`, only `websocket.send` events enter the middleware; `accept`, `close` and other events pass through directly.

## Notes

- Wraps only the WebSocket **send direction** (frames the server emits) and does not intercept inbound `receive_*` messages — handle inbound validation inside the endpoint loop.
- With `only_message=False` (default), all events enter the middleware: connect (`accept`), send message, disconnect (`close`); with `only_message=True`, only **message sending** enters, while connect/disconnect events pass through directly.
- Applies only to WebSocket endpoints declared on this layer, with the same layer isolation as `use_dep`; middleware declared in a nested `@Prefix` block does not affect other layers.
- Unlike native middleware: native middleware applies to the whole app via `app.add_middleware`; `use_ws_middleware` is declared as a class attribute, collected while parsing the class view, and wraps the send direction when the endpoint is called, intercepting only endpoints on this layer.
- WebSocket middleware works per connection rather than matching HTTP `final path + method` exactly, so parameterized WS routes (e.g. `/chat/{id}`) work fine and are not affected by the dynamic-path limitation in [HTTP middleware matching rules](/en/api/middleware/http#matching-rules).
````

#### `website/docs/en/api/routing/common-parameters.md`

- 状态：新增，改动 +89 / -0

````markdown
# Common Parameters for Route Decorators

The parameters of `Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` match FastAPI route parameters; unknown ones are passed through to `APIRoute`. This is the canonical parameter table for all of them; each HTTP method page only documents method-specific differences.

## Parameters

| Parameter                                         | Type                                       | Default                      | Description                                                |
| ------------------------------------------------- | ------------------------------------------ | ---------------------------- | ---------------------------------------------------------- |
| `path`                                            | `str`                                      | `''`                         | Route path, Starlette syntax such as `/{item_id}`           |
| `methods`                                         | `list[str]`                                | `['GET']`                    | Only `Req` can set it explicitly; HTTP verb decorators fix it |
| `response_model`                                  | `type \| None`                             | `None`                       | Response model for output filtering and OpenAPI docs       |
| `status_code`                                     | `int \| None`                              | `None`                       | Response status code                                       |
| `tags`                                            | `list[str \| Enum] \| None`                | `[]`                         | OpenAPI tags                                              |
| `dependencies`                                    | `Sequence[Depends] \| None`                | `None`                       | Route-level native FastAPI dependencies                    |
| `summary`                                         | `str \| None`                              | `None`                       | Short summary                                              |
| `description`                                     | `str \| None`                              | `None`                       | Detailed description                                       |
| `response_description`                            | `str`                                      | `'Successful Response'`       | Response description                                       |
| `responses`                                       | `dict[int \| str, dict] \| None`          | `None`                       | Additional response declarations                           |
| `deprecated`                                      | `bool \| None`                             | `None`                       | Mark deprecated                                            |
| `operation_id`                                    | `str \| None`                              | `None`                       | OpenAPI operationId                                        |
| `response_model_include` / `exclude`              | `IncEx \| None`                            | `None`                       | Response field include/exclude                             |
| `response_model_by_alias`                         | `bool`                                     | `True`                       | Serialize by alias                                         |
| `response_model_exclude_unset`                    | `bool`                                     | `False`                      | Exclude fields not explicitly set                          |
| `response_model_exclude_defaults`                 | `bool`                                     | `False`                      | Exclude fields equal to defaults                           |
| `response_model_exclude_none`                     | `bool`                                     | `False`                      | Exclude `None` fields                                      |
| `include_in_schema`                               | `bool`                                     | `True`                       | Visible in API docs                                        |
| `response_class`                                  | `type[Response]`                           | `Default(JSONResponse)`     | Default response class                                     |
| `name`                                            | `str \| None`                              | `None`                       | Route name used by `url_path_for`                          |
| `callbacks`                                       | `list[BaseRoute] \| None`                 | `None`                       | OpenAPI callback routes                                    |
| `openapi_extra`                                   | `dict[str, Any] \| None`                   | `None`                       | Extra OpenAPI fields                                       |
| `generate_unique_id_function`                     | `Callable[[APIRoute], str]`               | `Default(generate_unique_id)`| operationId generator                                      |
| `strict_content_type`                             | `bool`                                     | `Default(True)`              | Strictly reject JSON parsing without `Content-Type`, default `True`; inherits when unset |
| `max_body_size`                                   | `int \| None`                              | `None`                       | Body cap in bytes; `None` = unlimited/inherit, `0` = empty only, excess → **413** |
| `form_limits`                                     | `Any`                                      | `None`                       | Form limits dict: `max_fields` / `max_files` / `max_part_size`, excess → **400** |

Instance methods on a `Controller` (`.get(...)`, `.api_route(...)`) additionally accept `route_class_override` for a custom `APIRoute`.

## Route order and matching

- Within a layer, routes are registered in **declaration order**, and FastAPI matches in registration order. Put static paths before dynamic ones so `/{name}` does not swallow `/all`:

```python
@Controller('/user')
class UserController:
    @Get('/all')          # registered first: /user/all
    def get_all(self):
        return []

    @Get('/{name}')       # registered second: /user/{name}
    def get_by_name(self, name: str):
        return name
```

- Different Controllers / `@Prefix` blocks are all included into the same app; order depends on the `controllers=[...]` list of `provide_app`. When overlap is possible, place the more specific view earlier.
- Avoid duplicate `url + method` declarations across views; the first registered route wins, and layer middleware stacks on all duplicate routes.

## Return value

The decorator returns the **original function** without changing its signature; it only records the route configuration on the function. Class views and module-level functions are mounted by `provide_app(...)`; a chained call first registers on the `Controller` instance at decoration time, and `provide_app` then includes it into the app.

## Implementation principle

- Decorators only record route configuration on the function and return the original function; the signature is unchanged.
- Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])` to be mounted.
- A chained call (e.g. `@Controller('/api').get('/ping')`) first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app.
- Unknown keyword arguments are passed through to `APIRoute`.

## Example

```python
@Get('/users', response_model=list[UserVO], tags=['users'], summary='List users')
async def list_users():
    ...
```

Body-limit parameters can be set on a method decorator (per route) or on `Controller(...)` (whole group):

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

## Caveats

- Path parameters use Starlette syntax such as `/{item_id}`; dynamic segments have a known middleware-matching limitation — see [matching rules](/en/guide/middleware#matching-rules).
- An unset route-level body-limit parameter inherits the Controller/app configuration; an explicit route-level value overrides it.
````

#### `website/docs/en/api/routing/delete.md`

- 状态：新增，改动 +76 / -0

````markdown
# Delete

Decorator that registers a `DELETE` route.

## Signature

```python
Delete(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').delete('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Delete, provide_app


@Controller('/users')
class UserController:
    @Delete('/{user_id}', status_code=204)
    async def delete_user(self, user_id: int):
        return None


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Delete, provide_app


@Delete('/users/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').delete('/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
````

#### `website/docs/en/api/routing/get.md`

- 状态：新增，改动 +83 / -0

````markdown
# Get

Decorator that registers a `GET` route.

## Signature

```python
Get(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters) (`response_model`, `tags`, `dependencies`, `status_code`, `max_body_size`, etc.), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function** without changing its signature; the route configuration is recorded on the function and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/api').get('/ping')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, provide_app


class UserVO(BaseModel):
    id: int
    name: str


@Controller('/users')
class UserController:
    @Get('/{user_id}', response_model=UserVO, tags=['users'])
    async def get_user(self, user_id: int):
        return UserVO(id=user_id, name='Alice')


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

The final path is `/api/ping`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Use [Req](./req) when one function must handle multiple HTTP methods.
````

#### `website/docs/en/api/routing/head.md`

- 状态：新增，改动 +77 / -0

````markdown
# Head

Decorator that registers a `HEAD` route.

## Signature

```python
Head(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').head('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Head, provide_app


@Controller('/users')
class UserController:
    @Head('/{user_id}')
    async def head_user(self, user_id: int):
        # HEAD responses send headers only, no body
        return None


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Head, provide_app


@Head('/users/{user_id}')
async def head_user(user_id: int):
    return None


app = provide_app(controllers=[head_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').head('/{user_id}')
async def head_user(user_id: int):
    return None


app = provide_app(controllers=[head_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
````

#### `website/docs/en/api/routing/options.md`

- 状态：新增，改动 +77 / -0

````markdown
# Options

Decorator that registers an `OPTIONS` route.

## Signature

```python
Options(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').options('')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Options, provide_app


@Controller('/users')
class UserController:
    @Options()
    async def options_users(self):
        return {'allow': 'GET, POST'}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Options, provide_app


@Options('/users')
async def options_users():
    return {'allow': 'GET, POST'}


app = provide_app(controllers=[options_users])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').options('')
async def options_users():
    return {}


app = provide_app(controllers=[options_users])
```

The final path is `/users`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- CORS preflight requests are normally handled automatically by the CORS middleware; an explicit OPTIONS route is usually unnecessary.
````

#### `website/docs/en/api/routing/patch.md`

- 状态：新增，改动 +87 / -0

````markdown
# Patch

Decorator that registers a `PATCH` route.

## Signature

```python
Patch(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').patch('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None
    age: int | None = None


@Controller('/users')
class UserController:
    @Patch('/{user_id}')
    async def patch_user(self, user_id: int, body: UserPatch):
        return {'id': user_id, **body.model_dump(exclude_unset=True)}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot.core import Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None


@Patch('/users/{user_id}')
async def patch_user(user_id: int, body: UserPatch):
    return {'id': user_id, 'name': body.name}


app = provide_app(controllers=[patch_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').patch('/{user_id}')
async def patch_user(user_id: int):
    return {'id': user_id}


app = provide_app(controllers=[patch_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
````

#### `website/docs/en/api/routing/post.md`

- 状态：新增，改动 +88 / -0

````markdown
# Post

Decorator that registers a `POST` route.

## Signature

```python
Post(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').post('')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Post, provide_app


class UserCreate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Post(status_code=201)  # Empty path: POST /users
    async def create_user(self, body: UserCreate):
        return {'id': 1, **body.model_dump()}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot.core import Post, provide_app


class UserCreate(BaseModel):
    name: str


@Post('/users', status_code=201)
async def create_user(body: UserCreate):
    return {'name': body.name}


app = provide_app(controllers=[create_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').post('', status_code=201)
async def create_user():
    return {'id': 1}


app = provide_app(controllers=[create_user])
```

The final path is `/users`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Bodies are parsed as JSON by default; `Content-Type` enforcement is controlled by `strict_content_type`.
````

#### `website/docs/en/api/routing/put.md`

- 状态：新增，改动 +87 / -0

````markdown
# Put

Decorator that registers a `PUT` route.

## Signature

```python
Put(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`; supports Starlette path parameters such as `/{item_id}`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/users').put('/{user_id}')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Put, provide_app


class UserUpdate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Put('/{user_id}')
    async def update_user(self, user_id: int, body: UserUpdate):
        return {'id': user_id, **body.model_dump()}


app = provide_app(controllers=[UserController])
```

### Standalone top-level function

```python
from pydantic import BaseModel
from fastapi_boot.core import Put, provide_app


class UserUpdate(BaseModel):
    name: str


@Put('/users/{user_id}')
async def update_user(user_id: int, body: UserUpdate):
    return {'id': user_id, 'name': body.name}


app = provide_app(controllers=[update_user])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').put('/{user_id}')
async def update_user(user_id: int):
    return {'id': user_id}


app = provide_app(controllers=[update_user])
```

The final path is `/users/{user_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
````

#### `website/docs/en/api/routing/req.md`

- 状态：新增，改动 +85 / -0

````markdown
# Req

Generic HTTP route decorator; specify one or more HTTP methods with `methods`.

## Signature

```python
Req(
    path: str = '',
    methods: list[str] = ['GET'],
    **kwargs,
)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

| Parameter | Type      | Default  | Description                                       |
| --------- | --------- | -------- | ------------------------------------------------- |
| `path`    | `str`     | `''`     | Route path                                       |
| `methods` | `list[str]` | `['GET']` | Allowed HTTP methods; multiple accepted          |
| Others    | —         | —        | See [Common Parameters](./common-parameters)     |

## Return value

The decorator returns the **original function**. With multiple `methods`, one same-path route is registered per method; the configuration is mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. With multiple `methods`, one same-path route is registered per method; see [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Req, provide_app


@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    async def handle(self, item_id: int):
        return {'id': item_id}


app = provide_app(controllers=[ItemController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Req, provide_app


@Req('/items/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

The final path is `/items/{item_id}`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- `methods` defaults to `['GET']` when omitted.
- Unlike fixed-method decorators such as `Get`, `Req` does not limit the number of methods.
- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
````

#### `website/docs/en/api/routing/trace.md`

- 状态：新增，改动 +77 / -0

````markdown
# Trace

Decorator that registers a `TRACE` route.

## Signature

```python
Trace(path: str = '', **kwargs)
```

`kwargs` are the [common route parameters](./common-parameters), identical to FastAPI route parameters.

## Parameters

- `path`: route path, default `''`.
- See [Common Parameters for Route Decorators](./common-parameters) for the rest.

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/debug').trace('/trace')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. See [Common Parameters for Route Decorators](./common-parameters) for shared parameters and pass-through rules.

## Example

### Controller endpoint

```python
from fastapi_boot.core import Controller, Trace, provide_app


@Controller('/debug')
class DebugController:
    @Trace('/trace')
    async def trace_endpoint(self):
        return {'method': 'TRACE'}


app = provide_app(controllers=[DebugController])
```

### Standalone top-level function

```python
from fastapi_boot.core import Trace, provide_app


@Trace('/debug/trace')
async def trace_endpoint():
    return {'method': 'TRACE'}


app = provide_app(controllers=[trace_endpoint])
```

### Chained form (on a Controller instance)

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/debug').trace('/trace')
async def trace_debug():
    return 'trace'


app = provide_app(controllers=[trace_debug])
```

The final path is `/debug/trace`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Some HTTP clients and proxies disallow `TRACE`; actual availability depends on the deployment chain.
````

#### `website/docs/en/api/routing/websocket.md`

- 状态：新增，改动 +93 / -0

````markdown
# WebSocket (alias WS)

Decorator that registers a WebSocket route; `WS` is the exported alias of `WebSocket`.

## Signature

```python
WebSocket(
    path: str = '',
    name: str | None = None,
    dependencies: Sequence[Depends] | None = None,
)
```

## Parameters

| Parameter      | Type                          | Default | Description                          |
| -------------- | ----------------------------- | ------- | ------------------------------------ |
| `path`         | `str`                         | `''`    | WebSocket path                       |
| `name`         | `str \| None`                 | `None`  | Route name                           |
| `dependencies` | `Sequence[Depends] \| None`   | `None`  | Route-level native FastAPI dependencies |

## Return value

The decorator returns the **original function**; the route configuration is recorded and mounted by `provide_app` (class views) or via a chained `Controller` call.

## Implementation principle

The decorator only records route configuration on the function and returns the original function without changing its signature. Class-view methods are mounted by `provide_app(controllers=[...])`; module-level functions must also be passed to `provide_app(controllers=[...])`. A chained call such as `@Controller('/chat').websocket('/channel')` first registers on the Controller instance at decoration time, and `provide_app` then includes it into the app. WebSocket accepts only `path`, `name` and `dependencies`; HTTP route parameters are not supported.

## Example

### Controller endpoint

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, provide_app


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'msg': 'hello'})
        await websocket.close()


app = provide_app(controllers=[ChatController])
```

### Standalone top-level function

```python
from fastapi import WebSocket
from fastapi_boot.core import WS, provide_app


@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[ws_endpoint])
```

### Chained form (on a Controller instance)

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, provide_app


@Controller('/chat').websocket('/channel')
async def channel(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[channel])
```

The final path is `/chat/channel`. The chained form decorates a plain function (no `self`), so class-level `use_dep`, middleware and attribute injection are unavailable; `Controller(...)` options such as `tags` still apply. See [Routing and views](/en/guide/routing#choosing-a-view-style) for choosing between the three styles.

## Notes

- For class-view methods, the method must live in a `@Controller` class; for module-level functions, pass the function to `provide_app(controllers=[...])`.
- Only `path`, `name` and `dependencies` are accepted; HTTP route parameters such as `response_model` or `tags` are not supported.
- WebSocket middleware wraps the send direction during connection handling — see [Middleware](/en/guide/middleware#websocket-middleware).
- WS routes are not registered as MCP tools; stacking `MCPTool` on a WS endpoint emits an `invalid MCP decorator usage` warning by design.
````

#### `website/docs/en/api/tortoise/delete.md`

- 状态：新增，改动 +64 / -0

````markdown
# Delete

Subclass of `Insert` for DELETE statements; always returns the affected row count. It is exported from `fastapi_boot.tortoise_utils` as `Delete`.

## Signature

```python
Delete(sql: str, connection_name: str = 'default')
Delete.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. Top-level function decorator

```python
@Delete('delete from {table} where id={id}').fill(table='user')
async def delete_user(id: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Delete('delete from {table} where name={name}').fill(table='user')
    async def delete_by_name(self, name: str) -> int:
        ...
```

## How it works

- `Delete` subclasses `Insert` and inherits its execution flow: reuses `Sql` parsing and parameter binding, and always takes the first item of the result tuple as the affected row count.
- Exception behavior matches [Sql](./sql#how-it-works).

## Notes

- Usage matches [Insert](./insert); business values are parameter-bound and `.fill` is only for structural placeholders, and `.fill()` must be called before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
- This is a different class from `fastapi_boot.core.Delete` (the HTTP DELETE route decorator); distinguish them by import path. If both are needed in one module, alias one locally, e.g. `from fastapi_boot.tortoise_utils import Delete as SqlDelete`.
````

#### `website/docs/en/api/tortoise/insert.md`

- 状态：新增，改动 +65 / -0

````markdown
# Insert

Subclass of `Sql` for INSERT statements; always returns the affected row count.

## Signature

```python
Insert(sql: str, connection_name: str = 'default')
Insert.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Insert

rows = await (
    Insert('insert into {table} (name, age) values ({name}, {age})')
    .fill(table='user')
    .execute(name='foo', age=20)
)
```

### 2. Top-level function decorator

```python
@Insert('insert into {table} (name, age) values ({name}, {age})').fill(table='user')
async def insert_user(name: str, age: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # {dto.name} references the attribute of the dto argument
    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(table='user')
    async def create(self, dto: UserDTO) -> int:
        ...
```

## How it works

- `Insert` subclasses `Sql` and reuses its SQL parsing, placeholder filling and parameter binding.
- Both the decorator wrapper and `execute(**kwds)` take only the first item (affected rows) of `Sql`'s result tuple and discard the result rows; the function return annotation does not affect conversion.
- Exception behavior matches [Sql](./sql#how-it-works): uninitialized connections, placeholder evaluation failures and database errors propagate.

## Notes

- Business values go through parameter-bound `execute(**kwds)`; use `.fill` only for structural placeholders such as table names, and call `.fill()` before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
````

#### `website/docs/en/api/tortoise/select.md`

- 状态：新增，改动 +85 / -0

````markdown
# Select

Subclass of `Sql`; maps result rows to the model given by the return annotation or `expect`.

## Signature

```python
Select(sql: str, connection_name: str = 'default')
Select.execute(expect: type | None = None, /, **kwds)
```

`expect` is positional-only.

## Parameters

| Parameter         | Type            | Default | Description                                                                 |
| ----------------- | --------------- | ------- | --------------------------------------------------------------------------- |
| `sql`             | `str`           | —       | Same as [Sql](./sql)                                                        |
| `connection_name` | `str`           | `'default'` | Tortoise connection name                                                |
| `expect`          | `type \| None`  | `None`  | Expected type for direct calls: `BaseModel`/`Model` or `list[...]`          |
| `**kwds`          | —               | —       | Values for `{...}` placeholders, parameter-bound                            |

## Return value

Determined by annotation or `expect`:

| Annotation / `expect`            | Return value                                      |
| -------------------------------- | ------------------------------------------------- |
| Omitted, `list`, `list[dict]`    | `list[dict]`                                      |
| `T` (`BaseModel` / `Model`)      | `T` or `None`; multiple rows take the first + warning |
| `list[T]`                        | `list[T]` (`[]` when empty)                       |

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Select

# expect must be positional; single row returns UserVO or None
user = await (
    Select('select * from {table} where id={id}')
    .fill(table='user')
    .execute(UserVO, id=1)
)
```

### 2. Top-level function decorator

```python
@Select('select * from {table} where age>{age}').fill(table='user')
async def query_users(age: int) -> list[UserVO]:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # Placeholders can reference method args, self, or argument attributes,
    # e.g. {dto.age}, {self.name}
    @Select('select * from {table} where age>{age}').fill(table='user')
    async def older_than(self, age: int) -> list[UserVO]:
        ...
```

## How it works

- `Select` subclasses `Sql` and reads the function's `return` annotation at decoration time; direct calls to `execute(expect, ...)` set `expect` as the temporary function's `return` annotation, so both forms share the same mapping logic.
- It reuses `Sql`'s parameter binding and execution to obtain `list[dict]` rows, then maps by annotation:
  - Annotation omitted, `list`, or `list[dict]`: returns `list[dict]` as-is;
  - `list[T]`: constructs `T(**row)` for each row, returning `[]` when empty;
  - `T` (`BaseModel` / `Model`): returns `T(**rows[0])` when present or `None` when empty; multiple rows emit a warning and only the first is used.
- Exception behavior: union return annotations (`T | None` / `Optional[T]`) raise `TypeError` at runtime; SQL parsing, placeholder evaluation and database exceptions behave as in [Sql](./sql#how-it-works).

## Notes

- When a single type is declared but multiple rows are found, a warning is emitted and only the first row is returned; no rows return `None`.
- The return annotation must be a concrete type (`UserVO` or `list[UserVO]`); **do not use `UserVO | None` or `Optional[UserVO]`**, which raise `TypeError` at runtime. Whether the result is `None` is decided at runtime.
- `.fill` and placeholder rules match [Sql](./sql): never use `fill` with user input.
````

#### `website/docs/en/api/tortoise/sql.md`

- 状态：新增，改动 +108 / -0

````markdown
# Sql

Runs raw SQL; supports three styles — direct call, top-level function decorator, and DAO method decorator. Requires the Tortoise optional extra and initialized Tortoise connections.

## Signature

```python
Sql(sql: str, connection_name: str = 'default')
```

## Parameters

| Parameter         | Type  | Default      | Description                                                                                    |
| ----------------- | ----- | ------------ | ---------------------------------------------------------------------------------------------- |
| `sql`             | `str` | —            | Raw SQL with `{expression}` placeholders evaluated against function parameters (including `self`); supports `{dto.id}`, `{arr[0]}`, `{age + 1}`, etc. |
| `connection_name` | `str` | `'default'`  | Tortoise connection name                                                                       |

Instance methods:

| Method            | Description                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `fill(**kwds)`    | Direct string replacement for structural identifiers only; returns self for chaining                 |
| `execute(**kwds)` | Direct execution; business values are parameter-bound; returns `tuple[int, list[dict]]`             |
| `__call__(func)`  | Decorates a function/method; placeholders resolve from arguments (`{dto.id}` supported)              |

## Return value

- `await execute(...)` or a decorated function: always `tuple[int, list[dict]]` — **affected row count** and **result rows** (SQLite rows are converted to `dict`).
- `fill(...)`: returns `self` for chaining.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`; `fill` is only for structural placeholders such as table names.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Sql

rows, result = await (
    Sql('select * from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. Top-level function decorator

```python
@Sql('select * from {table} where id={id}').fill(table='user')
async def get_user_by_id(id: int):
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Sql('select * from {table} where name={name}').fill(table='user')
    async def get_by_name(self, name: str):
        ...
```

> **When SQL is resolved**: placeholders and the database dialect (`?` for SQLite, `%s` for MySQL, `$1` for PostgreSQL) are resolved on the first call, so `Sql` / `Select` / `Insert` / `Update` / `Delete` can all be decorated at module top level. See [Installation and setup](/en/guide/tortoise#installation-and-setup) for Tortoise initialization.

## Parameter binding and security

`{...}` has two filling mechanisms:

| Form | Parameterized | Best for |
| --- | --- | --- |
| `.fill(**kwargs)` | No — direct string replacement | Table/column names, `ORDER BY` columns, other structural parts |
| Function args / `execute(**kwds)` | Yes — driver binding | User input, dynamic conditions |

> **Use `fill` only for confirmed SQL structure; any business value from user/request input must go through function arguments or `execute` parameter binding.** `fill` does no escaping:

```python
# ❌ name is user-controlled, string replacement (fill does no escaping)
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ Direct call: name is parameter-bound via execute
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ Function/method decorator: {name} comes from the function argument, also parameter-bound
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO method decorators work the same way: `{name}` comes from the method argument (e.g. `async def get_by_name(self, name: str)`); never switch to `fill(name=...)`.

Call `.fill()` before the first decoration/execution; later changes to `{...}` no longer take effect.

## How it works

- The `Sql` constructor stores the `strip()`ped SQL and matches `{...}` placeholders with a regex; placeholders are converted to database dialect placeholders only on the **first call** (decorator wrapper or `execute`) — `?` for SQLite, `%s` for MySQL/PG, and `$1`, `$2`… for PostgreSQL — then the formatted SQL is reused without re-parsing.
- `fill` replaces structural placeholders with plain `str.replace`; business values are collected from function arguments or `execute(**kwds)`, placeholder expressions (e.g. `dto.id`, `self.name`, `age + 1`, `ids[0]`) are evaluated with function/method parameters (including `self`) as the namespace via `eval` (any valid Python expression, but no module-level globals), and the results are passed as the parameter list to Tortoise's connection `execute_query`, so the driver performs parameter binding.
- `execute(**kwds)` reuses the same execution path as the decorator via a temporary function signature, so direct calls and decorator usage behave identically.
- Return values come from Tortoise `execute_query`'s `(affected rows, result rows)`; under SQLite each result row is converted to `dict`.
- Exception behavior: Tortoise raises when connections are not initialized or `connection_name` does not exist; missing placeholder arguments or failed expression evaluation raise at call time; database errors propagate unchanged.

## Notes

- `{...}` placeholders are converted to the database dialect automatically (`?` for SQLite, `%s` for MySQL/PG, `$1`… for PostgreSQL); values are parameter-bound at execution, preventing injection.
- `.fill` is unescaped direct replacement and **must never be used for user input** — only for structural identifiers such as table/column names.
- For `Select` return mapping see [Select](/en/api/tortoise/select); `Insert` / `Update` / `Delete` always return the affected row count, see [Insert](/en/api/tortoise/insert).
````

#### `website/docs/en/api/tortoise/update.md`

- 状态：新增，改动 +63 / -0

````markdown
# Update

Subclass of `Insert` for UPDATE statements; always returns the affected row count.

## Signature

```python
Update(sql: str, connection_name: str = 'default')
Update.execute(**kwds) -> int
```

## Parameters

Identical to [Sql](./sql): `sql`, `connection_name`, and the `fill(**kwds)` / `execute(**kwds)` placeholder rules.

## Return value

Always `int` (affected rows), regardless of the function return annotation.

## Example

The examples assume [Tortoise initialization](/en/guide/tortoise#installation-and-setup) is done and the table is named `user`.

### 1. Direct call (non-decorator)

```python
from fastapi_boot.tortoise_utils import Update

rows = await (
    Update('update {table} set age={age} where id={id}')
    .fill(table='user')
    .execute(age=21, id=1)
)
```

### 2. Top-level function decorator

```python
@Update('update {table} set age={age} where id={id}').fill(table='user')
async def update_age(id: int, age: int) -> int:
    ...
```

### 3. DAO method decorator

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Update('update {table} set age={dto.age} where name={dto.name}').fill(table='user')
    async def update_by_dto(self, dto: UserDTO) -> int:
        ...
```

## How it works

- `Update` subclasses `Insert` and inherits its execution flow: reuses `Sql` parsing and parameter binding, and always takes the first item of the result tuple as the affected row count.
- Exception behavior matches [Sql](./sql#how-it-works).

## Notes

- Usage matches [Insert](./insert); business values are parameter-bound and `.fill` is only for structural placeholders, and `.fill()` must be called before the first decoration/execution (see [Sql](./sql#parameter-binding-and-security)).
````

#### `website/docs/en/examples/index.mdx`

- 状态：新增，改动 +19 / -0

```mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

Below is a complete runnable example covering the main framework capabilities:

- Three view styles (top-level FBV, chained FBV, CBV), `@Req`, deeply nested `@Prefix`, and `@Prefix()` layer isolation
- Dependency injection: `@Injectable` (including named registration), `@Bean`, `inject`, class-attribute/constructor injection, and `use_dep`
- HTTP / WebSocket middleware, including per-layer isolation for middleware declared inside a `@Prefix` block
- Sub-applications via `mount`, `RegisterTortoise` lifespan, and a custom FastMCP instance
- MCP tools grouped in the `mcp` directory (`@MCPTool` and native `@mcp.tool`)
- Tortoise raw SQL: `Sql`, `Select`, `Insert`, `Update`, `Delete`, parameter binding, and return mapping
- All HTTP endpoints wrap responses in `BaseResp` with explicit `response_model`

It also serves as the repository's test fixture; the entry is `tests/main.py` (the `main.py` in the file tree below) — run `python main.py` inside `tests/` to start it on port 8000, or run `pytest` to execute the tests.

An interactive debugger is built into the right panel: it always uses the built-in OpenAPI snapshot with simulated request/response, so no backend is needed. Simulated data stays consistent within the session for users and query results, and the Reset button restores all initial data. Once the server is running, open the per-sub-app Swagger docs at `http://127.0.0.1:8000/app1/docs` and `http://127.0.0.1:8000/app2/docs`.

To see how a business project is organized by modules and layers, see [Project Structure](/en/examples/project-structure).

<ExampleBrowser lang="en" />
```

#### `website/docs/en/examples/project-structure.mdx`

- 状态：新增，改动 +23 / -0

```mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

This page uses a simplified ordering system to show how to organize a larger project by modules and layers with FastAPI Boot. The project is split into user, menu, and order modules; each module includes `controller.py`, `service.py`, `dao.py`, and `schema.py` as needed, while Tortoise models shared by multiple services live in `shared/models/` (one file per domain), and reusable request dependencies live in `shared/hooks/`. The code viewer below shows the complete file tree and source code.

- **User module**: manages users with list, detail, and create endpoints
- **Menu module**: manages dish price and stock with list, detail, create, and stock-reduction logic
- **Order module**: queries are public; write operations (create/cancel) resolve the current user from the `Authorization: Bearer <user-id>` header via `use_dep(use_current_user_id)` (401 when missing or invalid), isolated by a nested `@Prefix()` layer. Creating an order validates the user, dish, and stock before deducting stock; cancelling checks status and restores stock. The order layer also uses `use_http_middleware` for request logging and timing (the `X-Request-Duration-Ms` response header).

Layer responsibilities:

| File            | Responsibility                                                        |
| --------------- | --------------------------------------------------------------------- |
| `controller.py` | Handle requests, validate input, return `BaseResp`; no business logic |
| `service.py`    | Business orchestration (orders, stock checks), may inject DAOs        |
| `dao.py`        | Data access with Tortoise raw SQL or QuerySet                         |
| `model.py`      | Module-local table models; shared models go in `shared/models/`       |
| `schema.py`     | Pydantic request/response models                                      |

The entry `app.py` creates the app and registers each module's Controller; `shared/lifespan.py` initializes the database and seeds sample users and dishes; `config.py` keeps database configuration in one place; `shared/models/` defines the shared Tortoise models per domain; `shared/hooks/use_pagination.py` provides a shared pagination hook (`page` / `page_size` → `offset` / `limit`); because only the list endpoint uses it, it is declared directly in the function signature via `Depends(...)` per best practice. `use_auth.py` resolves the authenticated user id from `Authorization: Bearer <user-id>` (in this demo the value after Bearer is the user id; production should use a signed token such as JWT) and is shared by the create/cancel endpoints, so it is declared once via `use_dep` on the nested `@Prefix()` layer; the user id is used for ownership checks (you can only order or cancel your own orders; cross-user access returns 403); `shared/middlewares/request_log.py` provides layer-scoped request logging.

The debug panel uses the built-in OpenAPI snapshot with simulated responses, so you can query users/dishes, create orders, reduce stock, and see out-of-stock errors; the Reset button restores the initial data. To run the real service, run `python src/order_system/main.py` or `uvicorn src.order_system.app:app --port 8001` inside `tests/` (the `main.py` in the file tree below is the ordering system's entry).

<ExampleBrowser lang="en" project="order" />
```

#### `website/docs/en/guide/common-dependency.md`

- 状态：修改，改动 +30 / -85

````markdown
# Shared Dependencies

Several endpoints in one Controller often share a dependency (auth, pagination, UA, tenant). `use_dep` lifts it to a class attribute: **declare once, use it on every endpoint of that layer**; the value is resolved **per request** and written to `self.<name>`.

Semantically it is equivalent to adding a FastAPI `Depends` to every endpoint of the layer, while keeping endpoint signatures clean.

## Basic usage

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

Key points:

- The attribute name is what you read as `self.ua`; declare multiple, and add a type annotation for docs/type checking.
- Exceptions raised by the dependency (e.g. `HTTPException`) fail the request before the endpoint runs, exactly like native `Depends`.
- Works for both HTTP and WebSocket routes.

See the [use_dep API](/en/api/di/use-dep) for the full signature and parameters (`use_cache`, `scope`, `max_concurrency`, etc.).

## Isolation with @Prefix

`@Prefix` both adds a path prefix and **isolates configuration by layer**. A `use_dep` declaration applies only to the layer where it is declared: inner blocks are unaffected by the outer Controller/Prefix, and inner declarations do not affect outer or deeper blocks. Each layer is its own class instance.

A common need: some endpoints under a prefix require auth while others are public.

When the dependency is declared inside the block, only inner endpoints are protected:

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Prefix, Put, use_dep


def get_p(p: str = Query()) -> str:
    if len(p) < 5:
        raise HTTPException(400, 'p must be at least 5 chars')
    return p


@Controller('/foo')
class FooController:
    @Get('/bar1')
    def fn1(self):
        # outside the block: no p and no validation
        return ''

    @Prefix('/bar23')
    class Bar23:
        p: str = use_dep(get_p)

        @Post('/bar2')
        def fn2(self):
            return self.p

        @Put('/bar3')
        def fn3(self):
            return self.p
```

Declare the dependency on the outer layer and wrap the public endpoints in an empty `@Prefix()` instead:

```python
@Controller('/foo')
class FooController:
    p: str = use_dep(get_p)

    @Post('/bar2')
    def fn2(self):
        return self.p

    @Prefix()
    class Public:
        @Get('/bar1')
        def fn1(self):
            return ''
```

> Isolation follows the **declaration layer's class/block**, not the path string. Two blocks may produce the same URL but keep independent configuration; duplicate `url + method` still stacks routes.

## Common patterns

### Auth and current user

```python
from fastapi import Header, HTTPException

def current_user(authorization: str | None = Header(default=None)):
    if not authorization:
        raise HTTPException(status_code=401, detail='Unauthorized')
    return verify_token(authorization)


@Controller('/orders')
class OrderController:
    user = use_dep(current_user)

    @Get('/mine')
    def mine(self):
        return {'uid': self.user.id}
```

### Pagination

Wrap the offset/limit calculation in a dependency, attach it with `use_dep`, and read it as `self.page_info`:

```python
from fastapi import Query
from fastapi_boot.core import Controller, Get, use_dep


def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}


@Controller('/books')
class BookController:
    page_info = use_dep(pagination)

    @Get('/')
    async def list_books(self):
        return self.page_info
```

`GET /books/` returns `{'offset': 0, 'limit': 20}`; `GET /books/?page=2&size=10` returns `{'offset': 10, 'limit': 10}`. Values outside `1..100` for `page`/`size` are rejected by FastAPI with 422.

### Composing dependencies

Dependency functions can depend on each other; FastAPI builds the tree, and `use_dep` simply attaches it to a class attribute:

```python
def get_db(): ...
def get_repo(db=Depends(get_db)): ...
```

## Relationship with native Depends

`use_dep` is just syntactic sugar over FastAPI's `Depends`; it reuses FastAPI's dependency resolution underneath, so behavior is identical — only the declaration site (class attribute) and read style (`self.xxx`) differ. See the [use_dep API](/en/api/di/use-dep) for details.

## use_dep vs attribute injection (DI): how to choose

Both expose values via `self.xxx`, but timing and lifecycle differ completely:

| Dimension          | `use_dep`                                  | `@Injectable` / attribute injection         |
| ------------------ | ------------------------------------------ | ------------------------------------------- |
| Resolution timing  | Per **request** (FastAPI resolution)       | Once at import/decoration (container singleton) |
| Request context    | Yes (`Request`/`Header`/`Query`/`Path`)   | No                                          |
| Lifecycle         | By `scope`/cache, can `yield` cleanup       | Process-wide singleton until shutdown      |
| Best for          | Auth user, pagination, UA, request DB session | Services, Repositories, config, pools      |
| Failure timing     | Before endpoint, per request               | Startup error at import time        |
| FastAPI alignment  | Fully aligned (OpenAPI, overrides)          | Own container, independent from FastAPI deps |

## Best practices

1. **Extract `use_dep` only when multiple endpoints of one layer reuse it**; single-endpoint deps belong in the signature, just like native `Depends`.
2. **Keep dependency functions focused on parsing, validation and resource acquisition**; put business logic in `@Injectable` Services.
3. **Manage request-scoped resources with `yield` dependencies** (connections, transactions) and choose an appropriate `scope` so resources are released.
4. **Declare cross-cutting logic such as auth on the outer Controller** and wrap public endpoints in an empty `@Prefix()` instead of relying on per-endpoint omission.
5. **Do not mutate variables on the `@Controller` class**: its instance is shared across requests, so `self.xxx = ...` can be overwritten by concurrent requests. Endpoints should only call injected dependencies.

## Next steps

- [Middleware](/en/guide/middleware): the same layer isolation rules
- [Routing & Views](/en/guide/routing): `@Prefix` concatenation and edge cases
- [Dependency Injection](/en/guide/dependency-injection): singletons outside requests
- [All API](/en/api/di/use-dep): `use_dep` parameter reference
````

#### `website/docs/en/guide/dependency-injection.md`

- 状态：修改，改动 +20 / -48

````markdown
# Dependency Injection

The framework ships a **process-wide singleton container** for business components such as Services, Repositories and configuration. Beans are created and registered when decorated (at import time), and every injection point shares the same instance.

> Examples omit `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## What problem it solves

Native FastAPI `Depends` fits per-request dependencies that may read request context; business components (database repositories, external clients, config) usually need:

- global singletons to avoid repeated connection setup;
- automatic constructor wiring instead of hand-written `new A(new B(...))`;
- the same `self.xxx` read style as Controllers.

The container itself is the framework-owned process-wide singleton registry (a `{type: instance}` map); `@Injectable` / `@Bean` are only the entry points that instantiate the decorated class or factory result at import time and register it into that container. It works alongside FastAPI's `Depends` with distinct responsibilities (see [comparison](/en/guide/common-dependency#use_dep-vs-attribute-injection-di-how-to-choose)).

## Registering beans

### @Injectable

Decorate a class to register **an instance** of it:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService: ...


@Injectable('user_service_v2')   # type + name
class V2UserService: ...
```

- Without a name it is registered **by type**; with a name it is registered **by type + name** (multiple implementations of one interface).
- Re-registering the same type (or type+name) logs a warning and **replaces** the old instance.

See the [Injectable API](/en/api/di/injectable) for the full signature and behavior.

### @Bean

Decorate a factory function to register its **return value**. The return annotation is mandatory; otherwise decoration raises `AssertionError`:

```python
from fastapi_boot.core import Bean


class User:
    def __init__(self):
        self.name = 'foo'


@Bean
def create_user() -> User:
    return User()


@Bean('admin')
def create_admin() -> User:
    return User()
```

Use `@Bean` for third-party classes, complex construction, or interface implementations. Factory parameters are injected by the container as well; see the [Bean API](/en/api/di/bean).

## Injecting dependencies

### Attribute injection

An attribute with **only an annotation and no assignment** participates automatically; no `__init__` needed. The type must already be registered, otherwise decoration raises `InjectFailException`:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo:
    def all(self):
        return []


@Injectable
class UserService:
    repo: UserRepo                    # inject by type
    admin: Annotated[User, 'admin']   # inject by type + name


@Controller('/user')
class UserController:
    service: UserService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name, 'users': self.service.repo.all()}
```

Supported on `@Controller` classes, nested `@Prefix` classes and `@Injectable` classes; see the [Injectable API](/en/api/di/injectable#notes) for full rules and boundaries.

### `__init__` parameter injection

Use when you want explicit control over construction. Parameters without defaults are injected by type (or `Annotated` type+name); parameters with defaults keep them; `*args` / `**kwargs` are skipped:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo: ...


@Injectable
class UserService:
    def __init__(self, repo: UserRepo, admin: Annotated[User, 'admin']):
        self.repo = repo
        self.admin = admin
```

### Factory parameter injection

`@Bean` function parameters are resolved by the container, allowing composed beans:

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('Three Kingdoms')
def sanguo() -> Book:
    return Book('Three Kingdoms')


@Bean('Collection')
def all_books(b1: Annotated[Book, 'Three Kingdoms']) -> list[Book]:
    return [b1]


# The produced object can itself be injected
@Injectable
class Library:
    books: Annotated[list[Book], 'Collection']
```

### Direct lookup: inject

Ask the container at any time, without decorators:

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

An unregistered type/name raises `InjectFailException`. Usable in plain functions, scripts and tests; see the [inject API](/en/api/di/inject).

For per-request values or anything needing `Request`/`Header`, use [`use_dep`](/en/guide/common-dependency); see the [comparison table](/en/guide/common-dependency#use_dep-vs-attribute-injection-di-how-to-choose). The two compose: inside a `use_dep` function you can `inject(Service)` a singleton.

## Best practices

1. **Register by interface and use names for multiple implementations** (`@Bean('redis')` / `@Bean('memory')`) so tests and production swap cleanly.
2. **Put construction in factories** for complex objects, third-party clients and config; declare dependencies as factory parameters for testability.
3. **Prefer explicit `__init__` injection** over attribute magic for IDE navigation and type checking; attribute injection is convenient for quick Controller assembly.
4. **Guarantee import order**: import all business modules centrally at entry, or drive imports through the `controllers` list.
5. **Never store request state in singletons** (current user, tenant, transaction): singletons are shared across all requests; pass request-scoped data via `use_dep` or explicit parameters.
6. **Use `@Injectable` DAOs with Tortoise decorators** — see [Tortoise Helpers](/en/guide/tortoise#working-with-dependency-injection).

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): per-request deps and `self.xxx`
- [Sub-applications](/en/guide/subapp): how the process-wide container is shared
- [Injectable API](/en/api/di/injectable) / [Bean API](/en/api/di/bean) / [inject API](/en/api/di/inject): parameters, behavior and boundaries
- [All API](/en/api/#dependency-injection): `Injectable`, `Bean`, `inject` reference
````

#### `website/docs/en/guide/index.md`

- 状态：修改，改动 +28 / -68

````markdown
# Getting Started

FastAPI Boot is a **declarative assembly layer for FastAPI**: describe routes, dependencies, middleware and MCP tools with decorators, then let `provide_app` mount everything. It does not replace FastAPI — what you get back is a standard `FastAPI` instance, so native capabilities (`mount`, `add_middleware`, exception handlers, lifespan, OpenAPI) all keep working.

## Requirements

- Python `>= 3.11`
- FastAPI `>=0.169` (docs and development verified against **0.169.1**), Pydantic `>=2.14`
- Installing the package brings in `fastapi`, `pydantic` and `uvicorn`

## Installation

```bash
pip install fastapi-boot
# or
uv add fastapi-boot
```

Optional extras:

| Extra                | Contents                                       |
| -------------------- | ---------------------------------------------- |
| `[mcp]`              | `fastmcp>=4.2.11`, MCP tool registration       |
| `[db]`               | Tortoise ORM + SQLite driver                   |
| `[db-mysql]`         | Tortoise ORM + MySQL driver                    |
| `[db-postgresql]`    | Tortoise ORM + PostgreSQL driver               |
| `[db-all]`           | All database drivers                            |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## Minimal example

Create `main.py`:

```python
import uvicorn
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app


# FBV: function-based view mounted directly on the app
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# FBV: mounted on a Controller, sharing its prefix
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV: class-based view (recommended)
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


# Every view must be registered here or it will not be mounted
app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

Resulting endpoints: `GET /r1`, `GET /r2`, `GET /r3/1`, `POST /r3/2`.

Open `http://127.0.0.1:8000/docs` for the auto-generated docs.

## Core mental model: collect first, mount later

Now that you've seen the example, here is the mechanism behind it. One thread to the whole library: **decorators only record declarations; `provide_app` performs the actual mounting.**

```text
Writing code (import time)            Starting the app (provide_app)
──────────────────────────            ──────────────────────────────
@Get / @Controller                    Mount routes, dependencies,
@use_dep / middleware / @MCPTool   middleware and MCP tools
        │                                    │
        └──── records (never touches FastAPI) ──► standard FastAPI instance
```

Therefore:

1. Decorators do not register routes immediately; they only record configuration.
2. `provide_app(controllers=[...])` mounts everything in one pass.
3. **Every view you use must be listed in `controllers`**, otherwise it stays inactive.

This lets Controllers live in arbitrary modules and be assembled centrally, similar to the Spring/NestJS scan-and-assemble idea.

### What happens to one request

```text
HTTP request
  → route matching
  → global / layer middleware (onion model)
  → FastAPI dependency resolution (use_dep runs here)
  → Controller method
  → response serialization (native FastAPI)
```

For the optional `app`, `controllers` and `mcp` parameters of `provide_app`, plus its implementation principle and boundaries, see [provide_app](/en/api/application/provide-app).

## Scaffolding with the CLI

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| Option     | Default   | Description                                              |
| ---------- | --------- | -------------------------------------------------------- |
| `--name`   | `demo`    | Controller name; also determines the generated file path |
| `--host`   | `127.0.0.1` | Bind host                                               |
| `--port`   | `8000`    | Listen port                                              |
| `--reload` | off       | Enable auto-reload                                       |

Generated layout:

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

Run `python main.py` from the project root. The command exits with an error if `main.py` or the same-named Controller file already exists.

## Next steps

- [Routing & Views](/en/guide/routing): declaration styles and view selection, parameters, `@Prefix`, WebSocket, path edge cases
- [Dependency Injection](/en/guide/dependency-injection): `@Injectable`, `@Bean`, `inject`, attribute injection
- [Shared Dependencies](/en/guide/common-dependency): `use_dep` and layer isolation
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split by business and assemble with `mount`
- [MCP Tools](/en/guide/mcp): expose selected Controller endpoints as MCP tools
- [Tortoise Helpers](/en/guide/tortoise): declarative raw SQL
- [All API](/en/api/): exports and parameter reference
````

#### `website/docs/en/guide/mcp.md`

- 状态：修改，改动 +44 / -201

````markdown
# MCP Tools

`@MCPTool()` registers selected HTTP endpoints as [MCP](https://modelcontextprotocol.io/) tools using FastAPI's official FastMCP integration (the same engine as `app.mcp()`), without duplicating function definitions. Endpoints without the decorator stay plain HTTP routes.

> Verified against FastAPI `0.169.1` + `fastmcp>=4.2.11`.

## Installation

```bash
pip install "fastapi-boot[mcp]"
```

Importing `MCPTool` without `fastmcp` installed fails.

## Basic usage

Stack `@MCPTool()` **above** the HTTP decorator on a `@Controller` method:

```python
from fastapi_boot.core import Controller, Get, MCPTool, Post, provide_app


@Controller('/book')
class BookController:
    @Post()
    async def add_book(self, book: BookDTO):
        ...

    @Get('/cnt')
    async def get_book_cnt(self):
        ...

    @MCPTool()
    @Get('/all')
    async def get_all_books(self):
        ...


app = provide_app(controllers=[BookController])
```

Only decorated methods are registered. **The order matters**: `@MCPTool()` must be the outer decorator; reversing it emits an `invalid MCP decorator usage` warning and no tool is registered.

The tool name defaults to the method name (**without** the Controller prefix), and the docstring becomes the tool description.

### The `mcp` parameter: when to pass it explicitly

`provide_app` defaults `mcp` to `None`:

- **Omit it (most common)**: no setup needed. When the first `@MCPTool()` is registered, the framework lazily calls `app.mcp()`, which mounts the default `/mcp` endpoint; all tools in the app share the instance, and nothing is created if there are no tools.
- **Pass it explicitly** for a custom path (`app.mcp('/assistant')`), auth (`app.mcp(auth=...)`), or sharing one instance with native `@mcp.tool`, resources and prompts. Once provided it is used as-is:

```python
from fastapi import FastAPI
from fastapi_boot.core import MCPTool, provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## Custom tool name and parameters

The first positional argument is the tool name; other parameters mirror FastMCP `tool()` — see the [MCPTool API](/en/api/mcp/mcp-tool) for the full list:

```python
@MCPTool('get_all_books', description='Return every book', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` falls back to the docstring. MCPTool is a decorator factory: its first argument is a name string only — there is no native `tool(name_or_fn)` function branch.

## Top-level functions: chained and bare routes

```python
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- The tool name is the **function name**; the HTTP path is the Controller prefix joined with the decorator path. `.post()`, `.put()`, `.delete()`, `.api_route()` work the same way.
- **Top-level functions must be listed explicitly in `provide_app(controllers=[...])`** to run mounting and registration at startup; class methods are collected with the Controller automatically.

## Final paths and endpoints (verified)

See the [MCPTool API: declaration forms and final paths](/en/api/mcp/mcp-tool#declaration-forms-and-final-paths) for the table mapping each declaration form to its HTTP path, MCP endpoint and tool name.

## How use_dep dependencies behave on MCP

MCP calls do not go through FastAPI dependency resolution: parameterless dependencies are dual-registered on the FastAPI and FastMCP sides, while parameterized dependencies are not dual-registered and degrade to plain tool inputs. See [MCPTool API: how use_dep dependencies behave on MCP](/en/api/mcp/mcp-tool#how-use_dep-dependencies-behave-on-mcp) for full details, examples and the comparison table; see the [use_dep API](/en/api/di/use-dep) for declaration and isolation rules.

## Error masking

FastMCP masks tool exception details by default; clients typically see only `Error calling tool '<name>'`, while the full traceback goes to server logs. Catch errors inside the tool and return a structured result when business errors must reach the client; see [MCPTool API: error masking](/en/api/mcp/mcp-tool#error-masking) for details.

## Limitations and security

- **Inputs should be scalars or Pydantic models the client can provide**: HTTP-only context (`Request`, headers, cookies, `UploadFile`) does not exist during MCP calls.
- **By default every tool is open to anyone who can reach the endpoint**, and global `dependencies` do not apply. Protect public deployments with `app.mcp(auth=...)` rather than HTTP auth inside `use_dep`; separate side-effecting tools (create/update/delete, payments, messages) from read-only ones; set `FASTAPI_PUBLIC_URL` for public domains.
- For behavior boundaries such as WebSocket routes not being registered, decorator order and invalid placement, see [MCPTool API: cases and boundaries](/en/api/mcp/mcp-tool#cases-and-boundaries).

## Debugging and verification

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

Troubleshooting:

1. Check `/docs` for HTTP routes and parameters.
2. `fastmcp list` to confirm tool names and schema.
3. Read server logs for internal exceptions (client details are masked).

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): `use_dep` declaration, isolation and dual registration
- [Sub-applications](/en/guide/subapp): MCP endpoint paths under `mount`
- [MCPTool API](/en/api/mcp/mcp-tool): full parameter list, how it works and behavior boundaries
- [Dependency Injection](/en/guide/dependency-injection): using Service singletons inside tools
````

#### `website/docs/en/guide/middleware.md`

- 状态：修改，改动 +6 / -32

````markdown
# Middleware

Declare middleware on a `Controller` or `@Prefix` block and it applies only to **routes defined directly on that layer**. Both HTTP and WebSocket middleware are supported, with signatures matching FastAPI.

> Examples omit `provide_app` assembly; all Controllers must be registered there. See [Getting Started](/en/guide/#minimal-example).

## HTTP middleware

It must be an async function:

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_http_middleware


async def log_middleware(request: Request, call_next: Callable):
    print('before:', request.url.path)
    response = await call_next(request)
    print('after:', response.status_code)
    return response


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(log_middleware)  # return value is just a placeholder; the attribute name is arbitrary

    @Get()
    def ping(self):
        return 'ok'
```

### Execution order: onion model

With multiple middleware, **later arguments are outer**; each middleware runs its pre-request logic before `await call_next(request)` and its post-response logic after it. See the [use_http_middleware API](/en/api/middleware/http#execution-order-onion-model) for the full diagram and explanation.

### Relation to native middleware

`use_http_middleware` only intercepts endpoints declared on this layer, while native `app.add_middleware` applies to the whole app (including unmatched requests like 404). See the [use_http_middleware API](/en/api/middleware/http#relation-to-native-middleware) for the comparison table and how to register global middleware.

## WebSocket middleware

The signature is `(websocket, call_next)`; `only_message` selects which events are intercepted:

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('check before message send')
    await call_next(websocket)
    print('after message send')


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(auth_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

| `only_message`    | Events entering the middleware                                                          |
| ----------------- | --------------------------------------------------------------------------------------- |
| `False` (default)  | All events: connect (`accept`), send message, disconnect (`close`)                      |
| `True`            | Only message sending; `accept` and `close` pass through directly                       |

> WS middleware wraps only the **send direction** (frames the server emits); inbound `receive_*` messages are not intercepted — handle inbound validation inside the endpoint loop. See the [use_ws_middleware API](/en/api/middleware/ws#notes) for full behavior and limits.

## Layer scope

Middleware applies only to endpoints **defined directly on the declaring class**, with the same layer isolation as `use_dep`:

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, Prefix, use_http_middleware


async def check_token(request: Request, call_next: Callable):
    return await call_next(request)


async def check_role(request: Request, call_next: Callable):
    return await call_next(request)


@Controller('/admin')
class AdminController:
    _ = use_http_middleware(check_token)   # only routes defined directly on this layer

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)  # only routes inside this block

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` passes only through `check_token`, and `/admin/secure/data` only through `check_role`. Declare once per layer and pass multiple functions together where possible.

## Matching rules

Layer HTTP middleware matches by **final path + request method** exactly, regardless of which Controller owns the route; routes with path parameters currently do not match, and duplicate `url + method` stacks both sides. See the [use_http_middleware API](/en/api/middleware/http#matching-rules) for the full rules and workarounds; WebSocket middleware works per connection and parameterized WS routes work fine — see the [use_ws_middleware API](/en/api/middleware/ws#notes).

## Best practices

1. **Use native `app.add_middleware` for global concerns** (CORS, compression, request IDs); use `use_http_middleware` only for business-domain/layer-isolated logic.
2. Declare once per layer and pass all functions together; remember the onion order (later arguments are outer).
3. Prefer `use_dep` or native `dependencies` for auth (dependency injection and OpenAPI annotations); use middleware only when you must rewrite request/response (logging, tracing, unified response envelopes).
4. WebSocket connection auth is usually done before `accept()` or via `dependencies`; use `only_message=True` for message handling.
5. Keep paths unique to avoid double execution from duplicate `url + method`.

## Next steps

- [Shared Dependencies](/en/guide/common-dependency): the same layer isolation rules
- [Sub-applications](/en/guide/subapp): multi-app mounting and path matching
- [Middleware API](/en/api/middleware/http): `use_http_middleware` parameters, matching rules and how it works
- [WebSocket Middleware API](/en/api/middleware/ws): `use_ws_middleware` parameters and behavior boundaries
- [All API](/en/api/#middleware): `use_http_middleware` and `use_ws_middleware` reference
````

#### `website/docs/en/guide/routing.md`

- 状态：修改，改动 +44 / -127

````markdown
# Routing & Views

Routes are declared with decorators: route decorators such as `@Get` and `Controller().get()` take the same parameters as FastAPI's `app.get`, and `Controller(...)` takes the same parameters as `APIRouter(...)` (plus the request-body limit options). **In all three styles the function or class must finally be passed to `provide_app(controllers=[...])` to be mounted on the app**: bare `@Get` and class views are mounted directly by `provide_app`; the chained form first registers the route on the Controller instance at decoration time, and `provide_app` then includes it into the app.

## Available decorators

| Decorator                                                      | FastAPI capability                         |
| -------------------------------------------------------------- | ------------------------------------------ |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options`  | Corresponding HTTP method                 |
| `Req` / `Controller().api_route()`                             | Generic route, methods via `methods=[...]`|
| `WS` (alias of `WebSocket`) / `Controller().websocket()`       | WebSocket route                            |

Full parameters: [All API](/en/api/routing/common-parameters).

### Style 1: module-level function (FBV)

Decorate a **module-level** function. The path has no Controller prefix.

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

### Style 2: chained on a Controller instance

A single-function endpoint mounted through a Controller, so it can carry a prefix.

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

The final path is `/api/ping`. `.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` mirror the standalone decorators; `.api_route(...)` and `.websocket(...)` work too.

### Style 3: class-based view (CBV, recommended)

Put the prefix on `@Controller`; method decorators own only their sub-path:

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, Post, provide_app


class UserDTO(BaseModel):
    name: str


@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto


app = provide_app(controllers=[UserController])
```

- Only class-view methods have `self`, which is injected automatically; styles 1 and 2 are plain functions without `self`, so class-attribute features such as `use_dep` shared dependencies and `use_http_middleware` layer-scoped middleware are unavailable (native `Depends` in function parameters and app-level middleware still work). A class-view method may omit `self`, but then it has no instance state.
- Path `''` (e.g. `@Post()`) means "use the current layer prefix", giving `POST /user`.
- Method decorators are active only when their class is decorated by `@Controller` (or lives in a `@Prefix` block).

## Choosing a view style

| What | When to use |
| --- | --- |
| `@Get('/ping')` on a module-level function | A single endpoint with no Controller prefix |
| `@Controller('/api').get('/ping')` | A single endpoint mounted through a Controller, with prefix and other router parameters |
| `@Controller('/user')` on a class | Groups of endpoints, **the recommended default** |

Guidance:

- Use **one `@Controller` class per business module**; put the prefix on the class and let methods own their paths.
- The first two are both single endpoints; they differ only in mount target: `@Get` bypasses the Controller, while the chained form adds a Controller prefix and group-level parameters.
- Mix all three styles.

## Generic routes: Req and api_route

To let one path answer multiple methods, use `Req` (or `api_route`) with `methods`:

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

The default is `['GET']`.

## Route parameters

`response_model`, `status_code`, `tags`, `dependencies`, `summary`, `responses`, `deprecated`, `openapi_extra`, etc. are passed straight through to FastAPI, just like native routes (e.g. `@Get('/all', response_model=list[str], summary='List all users')`). For the full list, the body-limit parameters (`strict_content_type` / `max_body_size` / `form_limits`, new in FastAPI 0.169) and their inheritance/override rules, see [Common Parameters for Route Decorators](/en/api/routing/common-parameters).

## Prefix: grouping and isolation

`@Prefix` divides a Controller into blocks that can be nested arbitrarily; prefixes concatenate in declaration order:

```python
from fastapi_boot.core import Controller, Get, Prefix

@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

The final path is `/admin/v1/ping`.

`@Prefix` does two things:

1. **Adds a common prefix** shared by every route in the block, nestable at any depth;
2. **Isolates configuration by layer**: `use_dep`, middleware and attribute injection apply only to the layer where they are declared. Inner and outer blocks do not affect each other. Each layer is a separate class and cannot read outer attributes — redeclare what you need.

A no-arg `@Prefix()` only isolates configuration without adding a path segment. For the full example (including `use_dep` and attribute injection) and the path assembly matrix, see [Prefix](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases).

## WebSocket

`WS` is an alias for the `WebSocket` route decorator and accepts only `path`, `name`, `dependencies`:

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS

@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

It can also be a function view mounted directly on the app. See [WebSocket](/en/api/routing/websocket) for the full parameters and notes; WebSocket middleware is covered in [Middleware](/en/guide/middleware#websocket-middleware); WebSocket routes are **not** registered as MCP tools.

## Route order and matching

Within a layer, routes are registered and matched in declaration order, so put static paths before dynamic ones; different Controllers / `@Prefix` blocks are registered in the order of the `provide_app(controllers=[...])` list, so place more specific views earlier when paths may overlap; avoid duplicate `url + method` declarations across views. For the full rules and example, see [Common Parameters for Route Decorators](/en/api/routing/common-parameters#route-order-and-matching).

## Assembly

Everything must go through `provide_app` or nothing is mounted:

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

The returned object is a standard `FastAPI`; keep calling `add_middleware`, `mount`, `add_exception_handler`, `include_router`, etc.

## Common mistakes

| Symptom | Cause / fix |
| ------- | ----------- |
| Route 404 though code looks right | View missing from `provide_app(controllers=...)` |
| Bare `@Get` inside a class is inactive | The class must be decorated by `@Controller` (or live in its `@Prefix` block) and passed to `provide_app`; functions nested inside other functions are not mounted |
| Chained function fails with missing `self` (422) | `self` belongs only to class views; chained/bare functions must not declare `self` |
| Endpoint in a nested class not active | Nested class must use `@Prefix` inside a `@Controller` |
| Controller construction error: prefix must not end with `/` | Remove the trailing slash from `Controller(prefix=...)`; see [edge cases](/en/api/controller/prefix#path-assembly-rules-and-verified-edge-cases) |
| Static path returns a dynamic value | Registration order; place static routes before `/{param}` |
| Injected attribute missing | Attribute has an assignment/default (only annotation is injected), or dependency is unregistered |

## Best practices

1. One `@Controller` per business module; use nested `@Prefix` blocks for layer-scoped dependencies and middleware.
2. Prefer class views; stack `@MCPTool()` outside the route decorator for endpoints exposed as MCP tools.
3. Declare static routes before dynamic ones; never duplicate `url + method`.
4. Put route-level limits such as `max_body_size` on the closest Controller and override per route only when needed.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): inject Services into Controllers
- [Shared Dependencies](/en/guide/common-dependency): extract repeated deps with `use_dep`
- [Middleware](/en/guide/middleware): HTTP / WebSocket middleware
- [Sub-applications](/en/guide/subapp): split and assemble with `mount`
- [All API](/en/api/routing/common-parameters): full parameter reference
````

#### `website/docs/en/guide/subapp.md`

- 状态：删除（以下为删除前完整内容），改动 +0 / -136

````markdown
# Sub-applications

Larger services are often split into business sub-apps while the root app only mounts them. This uses FastAPI's native `mount`; the root can be a plain `FastAPI` or an instance returned by `provide_app`.

## Layout

```text
.
├── main.py
└── modules
    ├── user1
    │   ├── app.py
    │   └── controller.py
    └── user2
        ├── app.py
        └── controller.py
```

## Root app

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
```

The root can also be assembled with `provide_app` (root Controllers and sub-apps coexist):

```python
from fastapi_boot.core import provide_app
from modules.user1.app import app as app1

app = provide_app(controllers=[RootController])
app.mount('/user1', app1)
```

## Sub-apps

Each sub-app assembles its own Controllers with `provide_app`:

```python
# modules/user1/app.py
from fastapi_boot.core import provide_app
from modules.user1.controller import UserController

app = provide_app(controllers=[UserController])
```

```python
# modules/user1/controller.py
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'user1'
```

The route carries the mount prefix, e.g. `GET /user1/user`.

## Paths and middleware matching

- `@Controller('/user')` + `@Get()` inside a sub-app is externally `/user1/user`.
- Middleware declared on a sub-app matches **internal paths**: the mount prefix (`/user1`) is stripped before matching, so it does not affect the result. Static routes such as `/user1/user/all` were verified to hit correctly.
- Known limitation: parameterized routes (`/user/{name}`) do not hit layer middleware due to template/actual-path mismatch; see [matching rules](/en/guide/middleware#matching-rules).

## MCP endpoints

Every sub-app that has called `app.mcp()` owns its FastMCP instance and `/mcp` endpoint. After mounting:

| Sub-app                         | MCP endpoint (external) |
| ------------------------------- | ----------------------- |
| `app.mount('/user1', app1)`     | `/user1/mcp`            |
| `app.mount('/user2', app2)`     | `/user2/mcp`            |

Business sub-apps therefore expose isolated MCP services, while multiple `@MCPTool()` decorators in one sub-app share that sub-app's single FastMCP instance. To aggregate tools at the root, keep them in one app or create `mcp` at the root and inject via `provide_app(mcp=mcp)` (mounted sub-app endpoints remain separate from the root endpoint).

## Shared dependencies: process-wide container

The DI container is a **process-wide singleton** independent of app instances. Beans registered in a sub-app are visible to the whole process, so a `@Injectable` service from `user1` can be injected directly into a `user2` Controller:

```python
# modules/user1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'user1'
```

```python
# modules/user2/controller.py
from fastapi_boot.core import Controller, Get
from modules.user1.service import UserService


@Controller('/user')
class User2Controller:
    service: UserService

    @Get()
    def fn(self):
        return 'user2'
```

Access via `self.service.greet()`. The prerequisite is that the `user1` module is imported — **import order is dependency order**; a missing dependency raises `InjectFailException` at decoration time. Importing all sub-app modules centrally at entry (or importing their `app`) guarantees this.

> Global sharing also means that two sub-apps registering an **unamed bean of the same type** replace each other with a warning. Use names to distinguish implementations across sub-apps or keep same-type beans within one business domain.

## Lifecycle and database

- Each sub-app is its own `FastAPI` with its own `lifespan`; Starlette manages mounted app lifespans.
- Tortoise connections are process-wide. Initialize `Tortoise.init` once at the root (or a unified startup hook); sub-apps select connections with `connection_name`. See [Tortoise Helpers](/en/guide/tortoise).
- For request-scoped resources shared across sub-apps, use `use_dep` `yield` dependencies with an explicit `scope`; never store them in global singletons.

## Best practices

1. Split by business domain; the root only mounts and hosts global middleware/exception handling.
2. Import all sub-app modules explicitly at entry to guarantee bean registration order; do not rely on implicit side effects.
3. Put cross-sub-app Services in a shared package and register once with `@Injectable`; distinguish same-type implementations by name.
4. Let each sub-app own `/<prefix>/mcp` for isolated MCP; aggregate at the root if a unified entry is needed.
5. Keep the clear hierarchy "mount prefix + single-segment Controller prefix" to avoid multi-segment prefix issues (see [routing edge cases](/en/guide/routing#path-assembly-rules-and-verified-edge-cases)).

## Next steps

- [Tortoise Helpers](/en/guide/tortoise): database tools in sub-apps
- [MCP Tools](/en/guide/mcp): sub-app MCP endpoints and custom instances
- [All API](/en/api/#provide_app): `provide_app` parameters
````

#### `website/docs/en/guide/subapp.mdx`

- 状态：新增，改动 +99 / -0

````mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

# Sub-applications

Larger services are often split into business sub-apps while the root app only mounts them. This uses FastAPI's native `mount`; the root can be a plain `FastAPI` or an instance returned by `provide_app`.

## Minimal example

The minimal sub-app layout has just 5 files: the root `main.py`, plus a `main.py` and `controller.py` for each of the two sub-apps.

- `main.py`: the root app; creates `FastAPI` and mounts two sub-apps via `app.mount('/app1', app1)` and `app.mount('/app2', app2)`; it ends with `if __name__ == '__main__': uvicorn.run('main:app', reload=True)`, so run `python main.py` (or `uvicorn main:app`) from the root directory.
- `app1/main.py`: assembles sub-app app1 with `provide_app(controllers=[...])`.
- `app1/controller.py`: `@Controller('/user')` + `@Get()`, externally served at `/app1/user`.
- `app2/main.py`: assembles sub-app app2 with `provide_app(controllers=[...])`.
- `app2/controller.py`: `@Controller('/order')` + `@Get()`, externally served at `/app2/order`.

The file tree and code area below show the full source of these 5 files:

<ExampleBrowser lang="en" project="subapp" hideDebug hideGithub />

The root can also be assembled with `provide_app` (root Controllers and sub-apps coexist):

```python
from fastapi_boot.core import provide_app
from app1.main import app as app1

app = provide_app(controllers=[RootController])
app.mount('/app1', app1)
```

## Paths and middleware matching

- `@Controller('/user')` + `@Get()` inside a sub-app is externally `/app1/user` (`/app2/order` for `app2`'s `@Controller('/order')`).
- Middleware declared on a sub-app matches **internal paths**: the mount prefix (`/app1`) is stripped before matching, so it does not affect the result. Static routes such as `/app1/user` were verified to hit correctly.
- Known limitation: parameterized routes (`/user/{name}`) do not hit layer middleware due to template/actual-path mismatch; see [matching rules](/en/guide/middleware#matching-rules).

## MCP endpoints

If a sub-app has created an MCP instance via `app.mcp()`, it owns its own FastMCP instance and `/mcp` endpoint. After mounting:

| Sub-app                     | MCP endpoint (external) |
| --------------------------- | ----------------------- |
| `app.mount('/app1', app1)`  | `/app1/mcp`             |
| `app.mount('/app2', app2)`  | `/app2/mcp`             |

Business sub-apps therefore expose isolated MCP services, while multiple `@MCPTool()` decorators in one sub-app share that sub-app's single FastMCP instance. To aggregate tools at the root, keep them in one app or inject a shared instance at the root as described in the `mcp` parameter of [provide_app](/en/api/application/provide-app) (mounted sub-app endpoints remain separate from the root endpoint). See [MCP Tools](/en/guide/mcp) for tool registration and endpoint details.

## Shared dependencies: process-wide container

The DI container is a **process-wide singleton** independent of app instances. Beans registered in a sub-app are visible to the whole process, so a `@Injectable` service from `app1` can be injected directly into an `app2` Controller:

```python
# app1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'app1'
```

```python
# app2/controller.py
from fastapi_boot.core import Controller, Get
from app1.service import UserService


@Controller('/order')
class OrderController:
    service: UserService

    @Get()
    def fn(self):
        return self.service.greet()
```

Access via `self.service.greet()`. The prerequisite is that the `app1` module is imported — **import order is dependency order**; a missing dependency raises `InjectFailException` at decoration time. Importing all sub-app modules centrally at entry (or importing their `app`) guarantees this.

> Global sharing also means that two sub-apps registering an **unamed bean of the same type** replace each other with a warning. Use names to distinguish implementations across sub-apps or keep same-type beans within one business domain.

## Lifecycle and database

- Each sub-app is its own `FastAPI` with its own `lifespan`; Starlette manages mounted app lifespans, but `mount` does not enter a sub-app lifespan automatically — enter it explicitly in the root lifespan when needed (e.g. `async with app1.router.lifespan_context(app1):`).
- Tortoise connections are process-wide. Initialize once at the root (or a unified startup hook) with `RegisterTortoise`; sub-apps select connections with `connection_name`. See [Tortoise Helpers](/en/guide/tortoise).
- For request-scoped resources shared across sub-apps, use `use_dep` `yield` dependencies with an explicit `scope`; never store them in global singletons.

## Best practices

1. Split by business domain; the root only mounts and hosts global middleware/exception handling.
2. Import all sub-app modules explicitly at entry to guarantee bean registration order; do not rely on implicit side effects.
3. Put cross-sub-app Services in a shared package and register once with `@Injectable`; distinguish same-type implementations by name.
4. Let each sub-app own `/<prefix>/mcp` for isolated MCP; aggregate at the root if a unified entry is needed.

## Next steps

- [Tortoise Helpers](/en/guide/tortoise): database tools in sub-apps
- [MCP Tools](/en/guide/mcp): sub-app MCP endpoints and custom instances
- [All API](/en/api/application/provide-app): `provide_app` parameters
````

#### `website/docs/en/guide/tortoise.md`

- 状态：删除（以下为删除前完整内容），改动 +0 / -219

````markdown
# Tortoise Helpers

`fastapi_boot.tortoise_utils` provides declarative raw SQL on top of Tortoise ORM: SQL lives in the decorator, business values are parameter-bound. Use it as a decorator or call it directly.

## Setup

Install the optional driver extra (import fails without it):

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # all
```

Define models (prefer a dedicated module such as `models.py`) and initialize connections at startup. The `Sql` family relies on an initialized Tortoise connection:

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel
from tortoise import Model, Tortoise, fields
from fastapi_boot.core import provide_app


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    age = fields.IntField()

    class Meta:
        table = 'user'


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(BaseModel):
    age: int


@asynccontextmanager
async def lifespan(app: FastAPI):
    # replace modules with your own model module path
    await Tortoise.init(db_url='sqlite://db.sqlite3', modules={'models': ['models']})
    await Tortoise.generate_schemas()
    yield
    await Tortoise.close_connections()


app = provide_app(FastAPI(lifespan=lifespan), controllers=[...])
```

With multiple databases, pass `connection_name` to `Sql` / `Select` (default `default`).

## API overview

| Decorator | Purpose                          | Return value                                  |
| --------- | -------------------------------- | --------------------------------------------- |
| `Sql`     | Base class for everything       | `tuple[int, list[dict]]`                     |
| `Select`  | Query                           | `M` / `list[M]` / `list[dict]` / `None`       |
| `Update`  | Update                          | `int` (row count)                             |
| `Insert`  | Insert                          | `int` (row count)                             |
| `Delete`  | Delete                          | `int` (row count)                             |

`M` is a `pydantic.BaseModel` or Tortoise `Model` subclass. `Update` / `Insert` / `Delete` are semantic wrappers around `Sql` that always return the affected row count.

## Three usage styles

Import the types from the `models` module below (put model definitions in `models.py`).

### Decorating a function

The return shape is driven by the annotation:

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


@Select('select * from {table}').fill(table=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### Decorating a class method

Placeholders can reference any parameter (including `self`), which makes DAO classes natural:

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Select
from models import User, UserDTO, UserVO


@Injectable
class UserDao:
    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {dto.age} reads a method parameter
    @Select('select * from {table} where age > {dto.age}').fill(
        table=User.Meta.table
    )
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### Direct calls

No decorator required:

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


async def get_by_name(name: str):
    return await (
        Select('select * from {table} where name={name}')
        .fill(table=User.Meta.table)
        .execute(UserVO, name=name)
    )
```

The first positional argument to `execute()` determines the return type (omit it for `list[dict]`); remaining keyword arguments bind by placeholder name and are parameter-bound too — no need to `fill` values. Note that `expect` is **positional-only**.

## Return mapping

`Select` maps results based on the function annotation (decorator form) or `execute(expect, ...)`:

| Annotation / `expect`          | Return value                                      |
| ------------------------------ | ------------------------------------------------- |
| Omitted, `list`, `list[dict]`  | `list[dict]`                                      |
| `T` (`BaseModel` / `Model`)    | `T` or `None`; **multiple rows → first + warning** |
| `list[T]`                      | `list[T]`                                         |

```python
# Single row: None when missing; multiple rows warn and take the first
@Select('select * from {table} where id={id}').fill(table='user')
async def get_one(id: int) -> UserVO: ...
```

`Sql.execute(**kwds)` always returns `(rows, list[dict])`; under SQLite each Tortoise row is converted to `dict`. `Insert` / `Update` / `Delete` return `int` affected rows regardless of annotation.

## Placeholders and parameter binding

`{...}` placeholders support two filling mechanisms differing in **parameterization**:

| Form              | Timing                          | Parameterized | Best for                       |
| ----------------- | ------------------------------- | ------------- | ------------------------------ |
| `.fill(**kwargs)` | Direct string replacement       | No            | Table/column names, structural  |
| Function/method args | At each execution            | Yes           | User input, dynamic conditions|
| `execute(**kwds)` | On direct call                  | Yes           | Same as above                  |

Placeholders support attribute and subscript expressions evaluated against decorated function/method arguments, the instance (`self`), or `execute(**kwds)` keywords: `{dto.id}`, `{self.name}`, `{arr[0].a}`.

### How it works

The framework converts `{...}` placeholders to the current database dialect and binds values through the driver at execution, so user input cannot cause SQL injection. `.fill()`, by contrast, is plain string replacement with no escaping; use it only for structural SQL such as table/column names.

### Security rule

> Use `fill` **only for confirmed SQL structure** such as table/column names. Business values and any user/request input must go through function arguments or `execute(**kwds)` parameter binding.

`fill` does no escaping; passing user input to it directly enables SQL injection:

```python
# ❌ Dangerous: user-controlled name via string replacement
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ Safe: name is parameter-bound
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)
```

Also note timing:

- Call `.fill()` **before first decoration/execution**; later changes to `{...}` no longer take effect.
- Placeholders support attribute/subscript expressions such as `{dto.id}`, `{self.name}`, `{arr[0].a}`, taking values from method arguments or `execute(**kwds)`; do not write complex expressions or reference variables that do not exist.

## Working with dependency injection

Adding `@Injectable` to a DAO keeps method decorators working; inject it into Services like any normal class:

```python
from fastapi_boot.core import Injectable


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table='user')
    async def get(self, id: int) -> UserVO: ...


@Injectable
class UserService:
    dao: UserDao

    async def find(self, id: int):
        return await self.dao.get(id)
```

DAOs are process singletons; the decorated wrapper functions are created once at class definition and safely reusable. `self` is among the arguments available to placeholder evaluation.

## Best practices

1. **Structure via `fill`, values via binding**: whitelist table/column names for `fill`; bind all user input.
2. Centralize queries in `@Injectable` DAOs; Controllers call Service/DAO and SQL never scatters across routes.
3. Declare single-row queries as `T | None` and handle `None`; declare lists as `list[T]` and heed the multiple-row warning.
4. Pass `connection_name` explicitly on every `Sql`/`Select` with multiple databases.
5. Initialize and close Tortoise in the startup `lifespan`; watch for repeated `init` under reload.
6. Prefer Tortoise QuerySets for joins, aggregation and pagination; reserve raw SQL for ORM-hard or performance-critical queries.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): registering and injecting DAOs and Services
- [Sub-applications](/en/guide/subapp): sharing the process-wide container and connections
- [All API](/en/api/#tortoise-helpers): `Sql`, `Select`, `fill`, `execute` reference
````

#### `website/docs/en/guide/tortoise.mdx`

- 状态：新增，改动 +132 / -0

````mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

# Tortoise Helpers

`fastapi_boot.tortoise_utils` provides declarative raw SQL on top of Tortoise ORM: SQL lives in the decorator, business values are parameter-bound. Decorate functions/methods or call the helpers directly.

## Installation and setup

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]"  # PostgreSQL
pip install "fastapi-boot[db-all]"         # all
```

The `Sql` family relies on an initialized Tortoise connection. `RegisterTortoise` is an async context manager: enter it with `async with` inside a `FastAPI(lifespan=...)` lifespan to handle initialization and closing. With multiple databases, pass `connection_name` to `Sql` / `Select` (default `default`).

## Example project

The minimal example has only `main.py` (creates the app and registers the `RegisterTortoise` lifespan) and a `src/` directory at the root; all other code lives under `src/`:

- `main.py`: creates `RegisterTortoise`, defines a lifespan with `@asynccontextmanager` that does `async with _register: yield`, then assembles the app via `provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])`; it ends with `if __name__ == '__main__': uvicorn.run('main:app', reload=True)`, so run `python main.py` (or `uvicorn main:app`) from the root directory.
- `src/config.py`: database connection and model module configuration.
- `src/model.py`: the `User` model (`Meta.table = 'user'`).
- `src/schema.py`: `UserVO` / `UserDTO`.
- `src/dao.py`: all three styles live here — `UserDao`'s decorated methods, the top-level `query_older_than`, and the direct call in `UserDao.find_by_name`.
- `src/service.py`: `UserService`, injecting `UserDao` through class attributes.
- `src/controller.py`: `UserController`, calling `UserService`.

The file tree and code area below show the full source:

<ExampleBrowser lang="en" project="tortoise" hideDebug hideGithub />

## Usage

`Sql` / `Select` / `Insert` / `Update` / `Delete` all support three styles, each shown in the example project:

- **DAO method decorator**: `UserDao` in `src/dao.py`, combined with `@Injectable` and injected into a Service (recommended)
- **Top-level function decorator**: `query_older_than` in `src/dao.py`; plain functions work too, just without `self`
- **Direct call**: `UserDao.find_by_name` in `src/dao.py`, `Select(...).fill(...).execute(expected_type, ...)`

See "Return values" below and the API pages for parameters and return types.

## Placeholder expressions

`{...}` in the SQL is a placeholder whose value can come from two sources:

- `fill(...)`: plain string replacement without escaping; only for fixed structure such as table names, and avoid user input, since it is spliced into SQL and risks [SQL injection](https://owasp.org/www-community/attacks/SQL_Injection).
- Function/method parameters or `execute(...)` keyword arguments: evaluated as a Python expression with the **function/method parameters (including `self`)** as the namespace, and the result is passed to the database as a parameter-bound value, effectively preventing SQL injection.

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserDTO, UserVO


@Injectable
class UserDao:
    min_age: int = 18

    @Select(
        'select * from {table} where age >= {self.min_age} and age < {age + 10} and name = {dto.name.upper()}'
    ).fill(table=User.Meta.table)
    async def search(self, dto: UserDTO, age: int) -> list[UserVO]: ...

    @Select('select * from {table} where id = {ids[0]}').fill(table=User.Meta.table)
    async def first_by_ids(self, ids: list[int]) -> UserVO: ...
```

Tips:

- Supported: parameter names `{age}`, attributes `{dto.name}` / `{self.min_age}`, subscripts `{ids[0]}`, arithmetic and function calls `{age + 10}` / `{dto.name.upper()}`, conditionals and any valid Python expression.
- Expressions can only access function/method parameters (including `self`) and Python built-ins, not module-level globals; keep `fill` for fixed structure such as table names.

## Return values

| Decorator | Return value |
| --- | --- |
| `Sql` | `tuple[int, list[dict]]` (affected rows, list of result rows) |
| `Select` | Mapped by return annotation or `expect`: omitted/`list`/`list[dict]` → `list[dict]`; `T` → `T` or `None` (warns and takes the first row if multiple); `list[T]` → `list[T]` |
| `Insert` / `Update` / `Delete` | `int` (affected row count) |

See the API pages for full signatures, parameters and implementation principles:

- [Sql](/en/api/tortoise/sql): base class, always returns `tuple[int, list[dict]]`
- [Select](/en/api/tortoise/select): query, maps by annotation or `expect` to `M` / `list[M]` / `list[dict]` / `None`
- [Insert](/en/api/tortoise/insert) / [Update](/en/api/tortoise/update) / [Delete](/en/api/tortoise/delete): writes, always return the affected row count `int`

## Working with dependency injection

A DAO decorated with `@Injectable` is a process-wide singleton and injects into Services like any dependency:

```python
@Injectable
class UserService:
    dao: UserDao

    async def list_adults(self) -> list[UserVO]:
        return await self.dao.older_than(18)
```

## Parameter binding and security

> **Use `fill` only for confirmed SQL structure; any business value from user/request input must go through function arguments or `execute` parameter binding.** `fill` does no escaping:

```python
# ❌ name is user-controlled, string replacement (fill does no escaping)
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ Direct call: name is parameter-bound via execute
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ Function/method decorator: {name} comes from the function argument, also parameter-bound
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO method decorators work the same way: `{name}` comes from the method argument besides `self` (e.g. `async def get_by_name(self, name: str)`); never switch to `fill(name=...)`.

For the full difference between `fill` and `execute` / function arguments, call timing and security rules, see [Sql](/en/api/tortoise/sql#parameter-binding-and-security).

## Notes

- Declare single-row queries with the concrete type `T` (a miss returns `None` at runtime, so handle it explicitly; do not use `T | None` / `Optional[T]` — union annotations are not supported by the current implementation); declare lists as `list[T]`. See [Select](/en/api/tortoise/select#notes).
- Prefer Tortoise QuerySets for complex joins, aggregation and pagination; reserve raw SQL for ORM-hard or performance-critical queries.

## Next steps

- [Dependency Injection](/en/guide/dependency-injection): registering and injecting DAOs and Services
- [Sub-applications](/en/guide/subapp): sharing the process-wide container and connections
- [All API](/en/api/#tortoise-helpers): `Sql`, `Select`, `fill`, `execute` reference
````

#### `website/docs/en/index.md`

- 状态：修改，改动 +6 / -0

```markdown
---
pageType: home

hero:
  name: FastAPI Boot
  text: A simple yet powerful FastAPI toolkit
  tagline: CBV, dependency injection, declarative shared dependencies and middleware, plus one-click MCP tool exposure
  image:
    src: /favicon.png
    alt: FastAPI Boot icon
  actions:
    - theme: brand
      text: Get Started
      link: /en/guide/
    - theme: alt
      text: API Reference
      link: /en/api/
    - theme: alt
      text: Examples
      link: /examples/

features:
  - title: Seamless FastAPI integration
    details: Inherits the full power of FastAPI and returns a standard FastAPI instance, with a CLI to scaffold a project in one command.
  - title: Mix CBV and FBV freely
    details: Class-based and function-based views can be nested freely; @Prefix organizes routes and configuration in layers.
  - title: IOC / DI / AOP done right
    details: Declare class attributes to get dependency injection with zero wiring; use_dep extracts per-request shared dependencies.
  - title: Shared dependencies
    details: Combine multi-level CBV to lift repeated Depends into one class attribute and keep endpoint signatures clean.
  - title: HTTP / WebSocket middleware
    details: Onion model, layer-scoped, with built-in HTTP and WebSocket middleware; lifecycle and exceptions stay native to FastAPI.
  - title: Expose MCP tools on demand
    details: Stack @MCPTool() on ordinary Controller endpoints to register them as MCP tools with auto-generated schemas, custom names and a shared FastMCP instance.
  - title: Declarative raw SQL
    details: Sql/Select/Insert/Update/Delete built on Tortoise ORM, parameter-bound values, safe fill for identifiers.
---
```

#### `website/docs/en/release-notes/index.md`

- 状态：修改，改动 +6 / -0

```markdown
# Release Notes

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
```

#### `website/docs/public/favicon.png`

- 状态：新增，二进制文件

二进制文件（favicon 图标），不展开内容。

#### `website/docs/zh/api/application/provide-app.md`

- 状态：新增，改动 +102 / -0

````markdown
# provide_app

创建并组装 `FastAPI` 实例，是所有视图与 MCP 工具的统一挂载入口。

## 签名

```python
provide_app(
    app: FastAPI | None = None,
    controllers: list[Any] = [],
    mcp: FastMCP | None = None,
) -> FastAPI
```

## 参数

| 参数          | 类型              | 默认值 | 说明                                                                                    |
| ------------- | ----------------- | ------ | --------------------------------------------------------------------------------------- |
| `app`         | `FastAPI \| None` | `None` | 已有的 `FastAPI` 实例；不传则新建。传入时只做路由/中间件/工具挂载                       |
| `controllers` | `list[Any]`       | `[]`   | 控制器类、顶层函数视图的列表；未传入的视图不会被挂载                                    |
| `mcp`         | `FastMCP \| None` | `None` | 已有的 `FastMCP` 实例（通常由 `app.mcp()` 创建）；不传则在注册首个 `MCPTool` 时惰性创建 |

## 返回值

标准的 `fastapi.FastAPI` 实例。

## 示例

```python
from fastapi import FastAPI
from fastapi_boot.core import provide_app

# 直接新建
app = provide_app(controllers=[UserController])

# 或传入已配好 lifespan / 异常处理器的实例
app = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])
```

### MCP 工具

```python
from fastapi import FastAPI
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()  # 装饰顺序：MCPTool 在外层
    @Get('/all')
    async def get_all_books(self):
        return [{'name': '三国演义'}]


# 不传 mcp：首个 MCPTool 注册时自动创建，默认端点 /mcp
app = provide_app(controllers=[BookController])

# 显式传入自定义路径的 FastMCP 实例
app = FastAPI()
mcp = app.mcp('/assistant')
provide_app(app=app, controllers=[BookController], mcp=mcp)
```

完整用法见 [MCP 工具](/guide/mcp)。

### 链式 Controller 函数与多应用复用

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# 链式 Controller 函数同样需要列入 controllers
app1 = provide_app(controllers=[top_level_fbv2])

# 同一个 Controller 或顶层函数可以分别挂载到多个应用
app2 = provide_app(controllers=[top_level_fbv2])
```

## 实现原理

- **先收集声明**：装饰阶段不直接操作 `FastAPI` 实例，只记录配置并登记任务：
  - `@Controller(...)` 装饰类时，解析类及嵌套 `@Prefix` 中的路由记录，创建控制器实例并登记 `include_router` 任务；
  - 顶层函数上的 `@Get` 等装饰器登记 `mount_to(app)` 任务；
  - 链式 `@Controller(...).get(...)` 装饰函数时，先把路由记录挂到该 `Controller` 上，再为该函数登记 `include_router` 任务；
  - `@MCPTool()` 只标记路由记录并登记 MCP 注册任务。
- **再由 `provide_app` 统一挂载**：`app` 不传时新建标准 `FastAPI()`；传入时只在其上追加挂载，不替换实例。随后遍历 `controllers`，按对象 id 触发对应任务，一次性完成路由、`use_dep` 依赖/中间件与 MCP 工具的挂载。类视图会被实例化并包装依赖与中间件；顶层函数直接挂到 app；链式 `Controller` 函数通过所属 `Controller` 的 `include_router` 挂载。未列入 `controllers` 的视图不会触发。
- **MCP 惰性创建**：MCP 注册任务执行时，若未显式传入 `mcp`，才调用 `app.mcp()` 创建默认 `/mcp` 端点的 FastMCP 实例；同一应用内后续工具复用该实例，没有 `@MCPTool` 时不会创建。显式传入的 `mcp` 原样使用，不再自动创建。
- **多应用复用**：任务按控制器/函数对象登记，同一个 Controller 类或顶层函数传给多个 `provide_app` 时会分别挂载到各应用。

## 注意

- `controllers` 是显式传入的，不是自动扫描；传入的类/函数必须已被导入，否则不会挂载。
- 未显式传 `mcp` 时，同一应用内的多个 `MCPTool` 共享同一个自动创建的 FastMCP 实例与 `/mcp` 端点。
- 同一个 Controller 类或顶层函数可以传给多个 app，路由会分别挂载。
- 链式 `@Controller(...).get(...)` 装饰的函数也必须列入 `controllers`，否则所属 `Controller` 不会被 include。
- `provide_app` 不会替换传入的 `app`，也不会改动其已有的 lifespan、异常处理器、CORS 等配置，只追加路由/中间件/工具挂载。
- `@MCPTool()` 与路由装饰器同时使用时，`MCPTool` 必须在外层（内层先记录路由）。
````

#### `website/docs/zh/api/controller/controller.md`

- 状态：新增，改动 +88 / -0

````markdown
# Controller

声明一组路由的控制器，继承自 `fastapi.APIRouter`。既可装饰类（多接口视图），也可通过链式 `.get(...)` 装饰单个顶层函数。

## 签名

```python
Controller(
    prefix: str = '',
    *,
    tags=None,
    dependencies=None,
    default_response_class=Default(JSONResponse),
    responses=None,
    callbacks=None,
    routes=None,
    redirect_slashes=True,
    default=None,
    dependency_overrides_provider=None,
    route_class=APIRoute,
    on_startup=None,
    on_shutdown=None,
    lifespan=None,
    deprecated=None,
    include_in_schema=True,
    generate_unique_id_function=Default(generate_unique_id),
    strict_content_type=True,
    max_body_size=None,
    form_limits=None,
)
```

除下列参数外，其余 `APIRouter` 参数原样透传。

## 参数

| 参数                       | 类型                          | 默认值                       | 说明                                                                 |
| -------------------------- | ----------------------------- | ---------------------------- | -------------------------------------------------------------------- |
| `prefix`                   | `str`                         | `''`                         | 路径前缀，不能以 `/` 结尾（Starlette 会拒绝）；见[路由拼接规则与实测边界](/api/controller/prefix#路径拼接规则与实测边界) |
| `tags`                     | `list[str \| Enum] \| None`    | `None`                       | 本组路由的 OpenAPI 标签                                              |
| `dependencies`              | `Sequence[Depends] \| None`   | `None`                       | 本组路由的原生 FastAPI 依赖                                         |
| `default_response_class`    | `type[Response]`              | `Default(JSONResponse)`      | 默认响应类                                                           |
| `responses`                | `dict[int \| str, dict] \| None` | `None`                     | 额外响应声明                                                         |
| `deprecated`               | `bool \| None`                | `None`                       | 是否废弃本组接口                                                     |
| `include_in_schema`         | `bool`                        | `True`                       | 是否出现在接口文档                                                   |
| `redirect_slashes`         | `bool`                        | `True`                       | 是否自动重定向斜杠                                                   |
| `strict_content_type`       | `bool \| DefaultPlaceholder`  | `Default(True)`              | Content-Type 严格校验；`Default` 表示继承上层                        |
| `max_body_size`            | `int \| None`                 | `None`                       | 请求体大小上限（字节）；`None` 表示继承/不限                        |
| `form_limits`              | `Any`                         | `None`                       | 表单解析限制 dict：`max_fields` / `max_files` / `max_part_size`      |

实例方法（`.get` / `.post` / `.api_route` 等）的参数与 FastAPI 路由装饰器一致，另支持 `route_class_override`。

## 返回值

- 装饰类时：返回**原类**；同时递归解析类中的方法与 `@Prefix` 块、创建实例并登记挂载任务。
- 链式调用时：返回函数装饰器，装饰后返回**原函数**。

两种形式最终都需要把类或函数传入 `provide_app(controllers=[...])` 才会挂到 app。

## 示例

```python
from fastapi_boot.core import Controller, Get

# 装饰类（多接口）
@Controller('/user', tags=['用户'])
class UserController:
    service: UserService    # 类属性注入

    @Get('/all')
    async def get_all(self):
        ...

# 装饰单个函数（链式 FBV）
@Controller('/api').get('/ping')
def ping():
    return 'pong'
```

## 实现原理

`@Controller` 装饰类时立即递归扫描类成员：路由方法记录为挂载任务，`@Prefix` 内嵌类递归处理，类属性注入、`use_dep` 与中间件声明在实例上登记；真正的路由注册延迟到 `provide_app(controllers=[...])` 统一执行。链式写法 `@Controller('/api').get(...)` 在装饰时先把函数登记到 Controller 实例上，再由 `provide_app` 一并挂载。

## 注意

- 装饰类时会递归扫描类中的方法与 `@Prefix` 块，创建实例并挂到该 Controller 的路由上，最后由 `provide_app` 统一加入 app。
- `prefix` 不要以 `/` 结尾，否则 FastAPI 会拒绝。
- 类视图内可用 `use_dep`、`use_http_middleware`、类属性注入等按层能力；链式 FBV 是普通函数，不具备这些类级能力。
````

#### `website/docs/zh/api/controller/prefix.md`

- 状态：新增，改动 +101 / -0

````markdown
# Prefix

在 `Controller` 内部划分隔离块的类装饰器，可任意层嵌套。

## 签名

```python
Prefix(prefix: str = '')
```

## 参数

| 参数       | 类型  | 默认值 | 说明                                                                 |
| ---------- | ----- | ------ | -------------------------------------------------------------------- |
| `prefix`   | `str` | `''`   | 块内公共路径前缀；空串只做配置隔离，不增加路径                       |

## 返回值

类装饰器，返回**原类**；同时把前缀记录到类上，供 `Controller` 解析时递归拼接路径与划分配置层。

## 示例

### 基本嵌套

```python
@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

最终路径为 `/admin/v1/ping`。

### 按层隔离配置

`@Prefix` 装饰的每个块都是**独立的类**：`use_dep`、中间件、类属性注入只收集声明所在层的类成员，内外层互不影响，也不会跨层继承；内层拿不到外层 Controller 的属性，需要时在内层重新声明。

```python
from fastapi_boot.core import Controller, Get, Prefix, use_dep, Injectable


@Injectable
class GreetingService:
    def greet(self, name: str) -> str:
        return f'hello {name}'


def get_p() -> str:
    return 'p'


@Controller('/foo')
class FooController:
    p = use_dep(get_p)
    svc: GreetingService        # 类属性注入：只写注解，不赋值

    @Get('/bar1')
    def fn1(self):
        return {'p': self.p, 'greet': self.svc.greet('outer')}

    @Prefix('/bar23')
    class Bar23:
        p = use_dep(get_p)     # 内层独立声明
        svc: GreetingService   # 内层同样需独立声明，否则访问不到

        @Get('/bar2')
        def fn2(self):
            return {'p': self.p, 'greet': self.svc.greet('inner')}
```

## 路径拼接规则与实测边界

以下矩阵基于 **FastAPI 0.169.1 实测**（`TestClient` 实际请求验证）。

| Controller 前缀        | Prefix | endpoint | 实测最终路径             | 结论 |
| ---------------------- | ------ | -------- | ------------------------ | ---- |
| `/foo`                 | 无     | `/all`   | `/foo/all`               | ✅   |
| `/foo`                 | `/bar23` | `/ping` | `/foo/bar23/ping`        | ✅   |
| `/foo`                 | `''`（仅隔离） | `/ping` | `/foo/ping`         | ✅   |
| `/user`                | 无     | `''`     | `/user`（`/user/` 也可访问） | ✅ |
| `/api/v1`             | 无     | `/ping`  | `/api/v1/ping`           | ✅   |
| `/a/b`                 | `/c`   | `/ping`  | `/a/b/c/ping`            | ✅   |
| `''`（空前缀）         | `/v1`  | `/ping`  | `/v1/ping`               | ✅   |
| `''`（空前缀）         | 无     | `/ping`  | `/ping`                  | ✅   |
| `/foo`                 | `/admin/v1` | `/ping` | `/foo/admin/v1/ping` | ✅   |
| `''`（空前缀）         | 无     | `''`     | —                        | ❌ FastAPI 拒绝：prefix 与 path 不能同时为空 |
| 以 `/` 结尾            | —      | —        | 构造 Controller 时报错   | ❌ Starlette 拒绝 |

**深层路径**：当每层需要各自的依赖或中间件时，用嵌套 `@Prefix('/v1')` 表达深层结构；只需要隔离配置、不需要额外路径时，用无参 `@Prefix()`。

## 注意

- 路径直接拼接：最终路径为 `/admin/v1/ping`。
- `use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响；内层拿不到外层 Controller 的属性，需要时在内层重新声明（见[按层隔离配置](#按层隔离配置)）。
- 无参 `@Prefix()` 只用于隔离配置（依赖/中间件/注入按层独立），不增加路径。
- Controller 的 `prefix` 不能以 `/` 结尾，否则构造 Controller 时报错（Starlette 拒绝）。
- 空前缀 Controller（`''`）与空路径 endpoint（`''`）同时出现会被 FastAPI 拒绝：prefix 与 path 不能同时为空。
- 重复声明相同的 `url + method` 时先注册者先生效，且层中间件会在多条重复路由上叠加，应避免。
````

#### `website/docs/zh/api/di/bean.md`

- 状态：新增，改动 +123 / -0

````markdown
# Bean

把工厂函数的返回值注册为 Bean，适合第三方类、复杂初始化与多实现。

## 签名

```python
Bean(func)                 # 返回值按返回注解类型注册
Bean(name)(func)           # 按 类型 + 名字 注册
```

## 参数

| 参数       | 类型                        | 说明                                                                 |
| ---------- | --------------------------- | -------------------------------------------------------------------- |
| `func_or_name` | `Callable \| str`       | 直接传函数表示按返回注解注册；传字符串则返回函数装饰器，按类型 + 名字注册 |

## 返回值

- `Bean(func)`：返回原函数 `func`。
- `Bean(name)(func)`：返回函数装饰器，应用后返回原函数。

注册时会注入工厂函数的参数并立即执行，再把返回值按**返回类型注解**注册。

## 用法

### 注册 Bean

```python
@Bean
def create_user() -> User:
    return User()

@Bean('admin')
def create_admin() -> User:
    return User()
```

### 工厂参数注入

工厂函数的参数由容器解析；参数写成 `Annotated[T, name]` 时按“类型 + 名字”注入，被依赖的 Bean 必须先注册：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('三国演义')
def sanguo() -> Book:
    return Book('三国演义')


@Bean('水浒传')
def shuihu() -> Book:
    return Book('水浒传')


@Bean('合集')
def all_books(
    b1: Annotated[Book, '三国演义'],
    b2: Annotated[Book, '水浒传'],
) -> list[Book]:
    return [b1, b2]


@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### 注入 Controller

注册好的 Bean 可注入到 `@Injectable` 类或 `@Controller` 的注解属性中，接口通过 `self` 读取：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable, provide_app


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class AdminService:
    admin: Annotated[User, 'admin']


@Controller('/user')
class UserController:
    service: AdminService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name}


app = provide_app(controllers=[UserController])
```

## 实现原理

- 装饰时（模块导入期）先由容器解析工厂函数的参数，再立即调用工厂函数。
- 返回值按**返回类型注解**注册进全局容器：不传名字按类型注册，传名字按“类型 + 名字”注册。
- 同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例；容器为进程级全局单例，多个子应用共享。
- 任何一步找不到依赖都会立即抛 `InjectFailException`（导入期快速失败）。

## 注意

- 返回值必须有类型注解，否则装饰时抛出 `AssertionError`。
- 与 `Injectable` 一样，工厂参数从全局容器注入；`*args` / `**kwargs` 会被忽略。
- 被依赖的 Bean 必须先注册（导入顺序即依赖顺序），详见 [Injectable API](/api/di/injectable#注意)。
````

#### `website/docs/zh/api/di/inject.md`

- 状态：新增，改动 +60 / -0

````markdown
# inject

从全局容器取出已注册的 Bean。

## 签名

```python
inject(tp: type[T], name: str | None = None) -> T
```

## 参数

| 参数   | 类型                | 默认值   | 说明                                                                 |
| ------ | ------------------- | -------- | -------------------------------------------------------------------- |
| `tp`   | `type[T]`           | —        | 目标类型，与 `Injectable` / `Bean` 注册时的类型一致                   |
| `name` | `str \| None`       | `None`   | 具名 Bean 的名字；与 `Annotated[T, name]` 注册的具名 Bean 匹配        |

## 返回值

容器中该类型（或类型 + 名字）对应的单例实例，类型标注为 `T`。未注册时抛出 `InjectFailException`。

## 用法

### 按类型获取

```python
from fastapi_boot.core import inject

service = inject(UserService)
```

### 按类型 + 名字获取

```python
admin = inject(User, 'admin')
```

### 在普通函数、脚本与测试中使用

`inject` 不依赖请求上下文，可在普通函数、脚本、测试中直接调用：

```python
from fastapi_boot.core import inject


def build_report():
    service = inject(UserService)
    return service.list_users()
```

类型或名字未注册时抛出 `InjectFailException`。

## 实现原理

容器本质是一个进程级 `{key: instance}` 注册表：按类型注册时 key 为类型，按名字注册时 key 为「类型 + 名字」。`Injectable` / `Bean` 在导入期把实例写入注册表，`inject` 只是按同样的 key 查表并返回；查不到直接抛出 `InjectFailException`，不会延迟创建或自动装配。

## 注意

- 容器是进程级全局的，多个子应用共享；具名解析按 `Annotated[T, name]` 或注册名匹配。
- 未注册的类型或名字会抛出 `InjectFailException`。
````

#### `website/docs/zh/api/di/injectable.md`

- 状态：新增，改动 +105 / -0

````markdown
# Injectable

把类实例注册为 Bean，装饰时即创建单例。

## 签名

```python
Injectable(cls)            # 按类型注册
Injectable(name)(cls)      # 按 类型 + 名字 注册
```

## 参数

| 参数       | 类型                | 说明                                                                 |
| ---------- | ------------------- | -------------------------------------------------------------------- |
| `class_or_name` | `type \| str`  | 直接传类表示按类型注册；传字符串则返回类装饰器，按类型 + 名字注册     |

## 返回值

- `Injectable(cls)`：返回原类 `cls`。
- `Injectable(name)(cls)`：返回类装饰器，应用后返回原类。

实例在装饰时立即创建：构造参数与"只注解无赋值"的类属性会按容器中的 Bean 完成注入，随后存入进程级全局容器。

## 用法

### 注册 Bean

```python
@Injectable
class UserService: ...

@Injectable('user_service_v2')
class V2UserService: ...
```

### 构造参数注入

装饰 `UserService` 时，构造参数 `repo` 按类型从容器解析并传入；被依赖的 `UserRepo` 必须先注册：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserRepo:
    def all(self):
        return [{'name': '张三'}]


@Injectable
class UserService:
    def __init__(self, repo: UserRepo):
        self.repo = repo

    def list_users(self):
        return self.repo.all()
```

### 注入 Controller 并在接口中使用

`@Controller` 类中只写注解、不赋值的属性会被注入，接口通过 `self.service` 读取：

```python
from fastapi_boot.core import Controller, Get, Injectable, provide_app


@Injectable
class UserService:
    def list_users(self):
        return [{'name': '张三'}]


@Controller('/user')
class UserController:
    service: UserService

    @Get('/all')
    async def list_users(self):
        return self.service.list_users()


app = provide_app(controllers=[UserController])
```

需要按名字注入（同一类型多个实现）时，用 `Annotated[UserService, '名字']`，详见[依赖注入](/guide/dependency-injection)。

## 实现原理

整个过程都发生在**模块导入期**，按三步执行：

1. **解析依赖**：读取构造函数的参数，按类型从容器取实例；参数写成 `Annotated[T, name]` 时按“类型 + 名字”取。
2. **创建实例**：用解析出的依赖完成构造；对 `@Injectable`，构造完成后再把“只注解、无赋值”的类属性逐个补注入到实例上。
3. **注册共享**：把得到的实例以类型（或“类型 + 名字”）为 key 存入全局容器，之后的 `inject()` 和其他 Bean 的构造参数拿到的都是同一个实例。

任何一步找不到依赖都会立即抛 `InjectFailException`，所以问题在**导入期快速失败**，而不是拖到第一个请求。

容器是**进程级全局单例**，多个子应用共享同一个容器，跨子应用可直接互相注入（见[子应用](/guide/subapp)）；同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例。

## 注意

- **只扫描当前类**。子类不会继承父类的依赖、`use_dep` 与中间件配置，需要时在子类重新声明。
- **导入顺序即依赖顺序**。被依赖的 Bean 必须先注册；未被任何入口导入的模块不会注册。把模块列入 `provide_app(controllers=[...])` 可保证其被导入。
- 类属性注入只对“只声明注解、没有赋值”的属性生效；写了赋值（如 `repo: UserRepo = None`）则保留你的值、跳过注入。
- `@Bean` 工厂函数的参数同样由容器解析（见 [Bean API](/api/di/bean)）。
````

#### `website/docs/zh/api/di/use-dep.md`

- 状态：新增，改动 +109 / -0

````markdown
# use_dep

作为类属性声明请求级依赖，结果在请求时写入 `self.<属性名>`。

## 签名

```python
use_dep(
    dependency: Callable[..., T | Coroutine[..., T]] | None,
    use_cache: bool = True,
    scope: Literal['function', 'request', 'lifespan'] | None = None,
    max_concurrency: int | None = None,
) -> T
```

## 参数

| 参数              | 类型                                                                          | 默认值  | 说明                                                                                          |
| ----------------- | ----------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `dependency`      | `Callable \| None`                                                            | —       | 依赖函数；内部即 `Depends(dependency)`，参数可由 FastAPI 解析                                  |
| `use_cache`       | `bool`                                                                        | `True`  | 是否复用同一请求内的结果，与 FastAPI 一致                                                     |
| `scope`           | `'function' \| 'request' \| 'lifespan' \| None`                              | `None`  | yield 依赖生命周期；`None` 同 FastAPI；`lifespan` 时 `use_cache` 必须为 `True`               |
| `max_concurrency` | `int \| None`                                                                 | `None`  | 依赖最大并发调用数；同一 `use_dep` 对象跨本层路由共享限额                                     |

## 返回值

返回一个 `Depends` 占位对象（类型标注为 `T`），只能作为类属性使用；请求处理时由框架解析并把结果写入实例属性。不能在普通函数体内调用取值。

## 用法

### 基本用法

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_dep


def get_ua(request: Request):
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua
```

### yield 依赖与 scope

`scope` 控制 yield 依赖的生命周期：`function` / `request` / `lifespan`；`None` 时沿用 FastAPI 默认，`lifespan` 时 `use_cache` 必须为 `True`。

```python
from fastapi_boot.core import Controller, Get, use_dep


def get_db():
    resource = ...
    try:
        yield resource
    finally:
        ...  # 释放资源


@Controller('/user')
class UserController:
    db = use_dep(get_db, scope='request')

    @Get('/')
    def list_users(self):
        return self.db
```

### max_concurrency

`max_concurrency` 限制该依赖的最大并发调用数，同一 `use_dep` 对象对本层所有路由统一生效：

```python
from fastapi_boot.core import Controller, Get, use_dep


def load_report():
    ...


@Controller('/report')
class ReportController:
    data = use_dep(load_report, max_concurrency=5)

    @Get('/')
    def read(self):
        return self.data
```

### HTTP 与 WebSocket

HTTP 与 WebSocket 路由都适用；依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，行为与原生 `Depends` 一致。

## 实现原理

`use_dep(...)` 返回一个 `Depends` 占位对象，声明在类属性上时本身不执行依赖函数；框架在请求处理时解析本层接口上的 `Depends`，并把结果写入 `self.<属性名>`，因此每个请求拿到独立结果，跨 `await` 与并发请求互不覆盖。

## 注意

- 等价于在本层每个接口上使用原生 `Depends`，校验、异常、缓存、`yield` 清理与并发限制行为完全一致，只是结果通过 `self.<属性名>` 读取。
- 不能在普通函数体内调用取值。
- MCP 差异：无参依赖会额外双挂 FastMCP `Depends` 并在 MCP 调用时执行；带参依赖不双挂，退化为普通工具入参。详见 [MCPTool API](/api/mcp/mcp-tool#注意)与[MCP 依赖行为](/guide/mcp#use_dep-依赖在-mcp-侧的行为)。
````

#### `website/docs/zh/api/index.md`

- 状态：修改，改动 +24 / -442

````markdown
# 所有 API

本页是 `fastapi_boot.core` 与 `fastapi_boot.tortoise_utils` 全部公开 API 的分类索引；每个 API 单独一页，作为完整参考包含**签名、参数表、返回值、用法示例、实现原理与注意**；上手流程与场景示例见对应指南章节。

## 导出列表

```python
from fastapi_boot.core import (
    # 应用
    provide_app,
    # 控制器
    Controller, Prefix,
    # 路由
    Get, Post, Put, Delete, Head, Patch, Trace, Options,
    Req, WebSocket as WS,   # WS 是 WebSocket 路由装饰器的别名
    # 依赖注入
    Injectable, Bean, inject, use_dep,
    # 中间件
    use_http_middleware, use_ws_middleware,
    # MCP
    MCPTool,
)

# Tortoise 工具
from fastapi_boot.tortoise_utils import Sql, Select, Update, Insert, Delete
```

> 内部模块（`core/routing.py`、`core/model.py`、`core/const.py`、`core/DI.py` 等）不在公开 API 承诺范围内，版本升级可能调整，请勿直接依赖。

## 应用

- [provide_app](/api/application/provide-app)：创建并组装 `FastAPI`，统一挂载视图与 MCP 工具。

## 控制器

- [Controller](/api/controller/controller)：继承 `APIRouter` 的控制器，装饰类或链式装饰函数。
- [Prefix](/api/controller/prefix)：Controller 内部的隔离块，可任意层嵌套。

## 路由

- [路由装饰器通用参数](/api/routing/common-parameters)：`Get` 等装饰器的完整参数总表。
- [Get](/api/routing/get) / [Post](/api/routing/post) / [Put](/api/routing/put) / [Delete](/api/routing/delete) / [Head](/api/routing/head) / [Patch](/api/routing/patch) / [Trace](/api/routing/trace) / [Options](/api/routing/options)：固定 HTTP 方法装饰器。
- [Req](/api/routing/req)：用 `methods` 指定一个或多个方法的通用装饰器。
- [WebSocket（WS）](/api/routing/websocket)：WebSocket 路由装饰器。

## 依赖注入

- [Injectable](/api/di/injectable)：按类型（或类型 + 名字）注册类单例。
- [Bean](/api/di/bean)：把工厂函数返回值按返回注解注册为 Bean。
- [inject](/api/di/inject)：从容器取出 Bean。
- [use_dep](/api/di/use-dep)：以类属性声明请求级依赖，通过 `self.<name>` 读取。

## 中间件

- [use_http_middleware](/api/middleware/http)：本层 HTTP 中间件（洋葱模型）。
- [use_ws_middleware](/api/middleware/ws)：本层 WebSocket 中间件。

## MCP

- [MCPTool](/api/mcp/mcp-tool)：把 HTTP 路由注册为 MCP 工具。

## Tortoise 工具

使用前需安装可选依赖并初始化 Tortoise，见 [Tortoise 工具](/guide/tortoise)。

- [Sql](/api/tortoise/sql)：原生 SQL，返回 `tuple[int, list[dict]]`。
- [Select](/api/tortoise/select)：查询并按注解映射为模型。
- [Insert](/api/tortoise/insert)：插入，返回受影响行数。
- [Update](/api/tortoise/update)：更新，返回受影响行数。
- [Delete](/api/tortoise/delete)：删除，返回受影响行数。

## 下一步

- 回到[快速开始](/guide/)串一遍完整流程
- 查看[依赖注入](/guide/dependency-injection)与[公共依赖](/guide/common-dependency)的使用场景
- 查看 [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- 查看 [Tortoise 工具](/guide/tortoise)：参数化原生 SQL 与安全实践
````

#### `website/docs/zh/api/mcp/mcp-tool.md`

- 状态：新增，改动 +177 / -0

````markdown
# MCPTool

装饰器工厂，把 Controller 的 HTTP 路由注册为 MCP 工具。使用前需安装 `fastapi-boot[mcp]`。快速上手见 [MCP 工具指南](/guide/mcp)。

## 签名

```python
MCPTool(
    name: str | None = None,
    *,
    version: str | int | None = None,
    title: str | None = None,
    description: str | None = None,
    icons: list[mcp_types.Icon] | None = None,
    tags: set[str] | None = None,
    output_schema: dict[str, Any] | EllipsisType | None = ...,
    annotations: mcp_types.ToolAnnotations | dict[str, Any] | None = None,
    meta: dict[str, Any] | None = None,
    app: AppConfig | dict[str, Any] | bool | None = None,
    task: bool | TaskConfig | None = None,
    timeout: float | None = None,
    auth: AuthCheck | list[AuthCheck] | None = None,
    run_in_thread: bool = True,
)
```

其余参数与 FastMCP `tool()` 关键字参数一一对应。

## 参数

| 参数            | 类型                                              | 默认值 | 说明                                                                 |
| --------------- | ------------------------------------------------- | ------ | -------------------------------------------------------------------- |
| `name`          | `str \| None`（位置参数）                         | `None` | 工具名；默认取函数名                                                 |
| `version`       | `str \| int \| None`                              | `None` | 工具版本                                                             |
| `title`         | `str \| None`                                     | `None` | 工具标题                                                             |
| `description`   | `str \| None`                                     | `None` | 工具描述；未传时使用函数 docstring                                   |
| `icons`         | `list[mcp_types.Icon] \| None`                    | `None` | 图标                                                                 |
| `tags`          | `set[str] \| None`                                | `None` | 标签                                                                 |
| `output_schema` | `dict \| Ellipsis \| None`                        | `...`  | 输出 Schema；`...` 表示自动生成                                      |
| `annotations`   | `ToolAnnotations \| dict \| None`                 | `None` | MCP 注解                                                             |
| `meta`          | `dict[str, Any] \| None`                          | `None` | 自定义元数据                                                         |
| `app`           | `AppConfig \| dict \| bool \| None`               | `None` | 应用配置                                                             |
| `task`          | `bool \| TaskConfig \| None`                      | `None` | 任务配置                                                             |
| `timeout`       | `float \| None`                                   | `None` | 超时秒数                                                             |
| `auth`          | `AuthCheck \| list[AuthCheck] \| None`            | `None` | 鉴权检查                                                             |
| `run_in_thread` | `bool`                                            | `True` | 是否在线程中运行同步函数                                             |

## 返回值

路由装饰器，返回**原函数**，并在路由记录上标记 `is_mcp_tool`；MCP 注册延迟到 `provide_app` 执行。必须带括号使用，且位于 HTTP 路由装饰器**外层**。

## 示例

```python
from fastapi_boot.core import Controller, Get, MCPTool, provide_app


@Controller('/book')
class BookController:
    @MCPTool()
    @Get('/cnt')
    async def get_book_cnt(self):
        ...


# 顶层函数形态一：链式装饰，HTTP 路径 = Controller 前缀 + .get 路径
@MCPTool('get_book')
@Controller('/mcp1').get('/get')
def get_book(name: str):
    ...


# 顶层函数形态二：裸 @Get，无 Controller 前缀，路径即装饰器参数
@MCPTool()
@Get('/bare')
def bare_top(q: str):
    ...


app = provide_app(controllers=[BookController, get_book, bare_top])
```

三种写法对应的 HTTP 路径分别是 `/book/cnt`、`/mcp1/get`、`/bare`；两种顶层函数都必须显式加入 `provide_app(controllers=[...])`。各形态的完整路径与端点对照见下文[三种声明形态与最终路径](#三种声明形态与最终路径)，快速上手见[顶层函数：链式装饰与裸路由](/guide/mcp#顶层函数链式装饰与裸路由)。

## 实现原理

- 装饰器在路由记录 `EndpointRouteRecord` 上标记 `is_mcp_tool` 并保存 `mcp_tool_params`，返回原函数；类方法在 Controller 被解析时收集带标记的记录，链式单路由与顶层函数在装饰时登记，实际注册统一延迟到 `provide_app` 执行。
- `provide_app` 的 `mcp` 为 `None` 时，在首个工具注册时才惰性调用 `app.mcp()` 创建 FastMCP 实例并默认挂载 `/mcp`；同一 app 的工具共享该实例，没有任何工具时不会创建。显式传入 `mcp` 时直接使用该实例，不再自动创建。
- MCP 调用**不经过 FastAPI 依赖解析**——这是 FastAPI 官方集成的固有边界（[官方文档](https://fastapi.tiangolo.com/tutorial/mcp/)明确：全局 dependencies 也不适用于 MCP 工具）。
- 注册到 FastMCP 前，框架会适配 endpoint 签名：对 `Annotated` 中的 FastAPI `Depends`，若依赖函数无参数，则追加 FastMCP `Depends`，实现**无参 `use_dep` 双挂**；带参依赖无法双挂，退化为普通工具入参。详见下文[use_dep 依赖在 MCP 侧的行为](#use_dep-依赖在-mcp-侧的行为)。

## 情况与边界

### 三种声明形态与最终路径

| 形态 | HTTP 路径 | MCP 端点 | 工具名 |
| --- | --- | --- | --- |
| `@Controller('/book')` + `@Get('/cnt')` | `/book/cnt` | `/mcp` | 函数名或 `name` |
| 链式 `@Controller('/mcp1').get('/get')` | `/mcp1/get` | `/mcp` | 函数名 |
| 裸 `@Get('/bare')` 顶层函数 | `/bare` | `/mcp` | 函数名 |
| 子应用 `app.mount('/app1', app)` | `/app1/book/cnt` | `/app1/mcp` | 函数名 |
| 自定义 `app.mcp('/assistant')` | 同上 | `/assistant` | 函数名 |

- 工具名默认取函数名（**不含** Controller 路径前缀），方法 docstring 会成为工具描述；`description` 缺省时回退到 docstring。
- 链式形态的工具名取函数名，HTTP 路径为 Controller 前缀与装饰路径拼接；`.post()` / `.put()` / `.delete()` / `.api_route()` 同理。
- **顶层函数必须显式加入 `provide_app(controllers=[...])`**，启动时才会执行挂载与注册；类方法随 Controller 自动收集。
- **WebSocket 不注册为工具**：在 `@WS()` 方法或 `.websocket(...)` 上叠加 `@MCPTool()` 只会在启动时告警 `invalid MCP decorator usage`，WebSocket 路由本身正常，也不影响同类的 HTTP 工具；装饰位置非法（非路由函数等）同样告警且不注册。
- **装饰顺序不能反**：`@MCPTool()` 必须在 `@Get()` / `@Post()` 之上，颠倒会触发 `invalid MCP decorator usage` 警告且不注册。

### use_dep 依赖在 MCP 侧的行为

MCP 调用**不经过 FastAPI 依赖解析**——这是 FastAPI 官方集成的固有边界（[官方文档](https://fastapi.tiangolo.com/tutorial/mcp/)明确：全局 dependencies 也不适用于 MCP 工具）。

**无参依赖**会在 FastAPI 与 FastMCP 两侧双挂，MCP 调用时执行，结果注入 `self.config`，且不出现在工具入参中：

```python
def get_default_config() -> dict:
    return {'a': 1}


@Controller('/book')
class BookController:
    config = use_dep(get_default_config)

    @MCPTool()
    @Get('/cnt')
    async def get_cnt(self):
        return self.config
```

**带参依赖**（`Path()` / `Query()` / `Request` 等）无法双挂：MCP 直调时依赖函数不执行，对应参数退化为客户端传入的普通工具入参：

```python
def ensure_book_exists(name: Annotated[str, Path()]) -> str:
    if not book_service.exist_book(name):
        raise HTTPException(status_code=404, detail='Book Not Found')
    return name


@Controller('/book')
class BookController:
    book_name = use_dep(ensure_book_exists)

    @MCPTool()
    @Get('/{name}')
    async def get_book(self):
        return self.book_service.get_book(self.book_name)
```

| 场景 | HTTP | MCP |
| --- | --- | --- |
| 书名不存在 | 依赖抛 `404` | 依赖不执行，不做校验 |
| 参数来源 | 路径 `/book/{name}` | 工具入参，由客户端传入 |
| 鉴权 / `Request` | 正常解析 | 不生效，等于裸调用 |

`use_dep` 的声明、隔离与双挂规则见 [use_dep API](/api/di/use-dep) 和 [公共依赖指南](/guide/common-dependency)。

### 错误遮蔽

FastMCP 默认遮蔽工具异常详情，客户端通常只看到 `Error calling tool '<name>'`，完整堆栈在服务端日志。需要把业务错误返回给客户端时，在工具函数内捕获并返回结构化结果。

### 自定义 mcp 实例与端点

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：无需配置。第一个 `@MCPTool()` 注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点，同一 app 的工具共享一个实例；没有任何工具时不会创建。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建；示例见 [MCP 工具指南：mcp 参数](/guide/mcp#mcp-参数什么时候显式传)。

## 注意

- HTTP 路由与 MCP 工具来自同一份函数声明；未加 `MCPTool` 的接口不注册工具。
- 必须带括号使用，且位于 HTTP 路由装饰器**外层**；MCPTool 是装饰器工厂，第一个位置参数只接受名字字符串——没有原生 `tool(name_or_fn)` 的函数分支。
- 未传 `mcp` 实例时自动创建并共享同一个 `/mcp` 端点；显式传入则直接使用（见[自定义 mcp 实例与端点](#自定义-mcp-实例与端点)）。
- 顶层函数（链式或裸 `@Get`）需显式加入 `provide_app(controllers=[...])`。
- MCP 调用不经过 FastAPI 依赖解析；带参 `use_dep` 不双挂。详见[use_dep 依赖在 MCP 侧的行为](#use_dep-依赖在-mcp-侧的行为)与 [use_dep API](/api/di/use-dep)。
- 入参只放客户端可提供的标量或 Pydantic 模型：`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文在 MCP 调用中不存在。
- 默认任何能访问端点的人都能调用全部工具，且全局 `dependencies` 不生效；公网暴露时用 `app.mcp(auth=...)` 做鉴权，详见 [MCP 工具指南：限制与安全](/guide/mcp#限制与安全)。
````

#### `website/docs/zh/api/middleware/http.md`

- 状态：新增，改动 +144 / -0

````markdown
# use_http_middleware

声明本层 HTTP 中间件，仅作用于同一层的接口。快速上手见 [中间件指南](/guide/middleware#http-中间件)。

## 签名

```python
use_http_middleware(
    *dispatches: Callable[[Request, Callable[[Request], Awaitable[Response]]], Any]
)
```

## 参数

| 参数         | 类型        | 说明                                                                       |
| ------------ | ----------- | -------------------------------------------------------------------------- |
| `dispatches` | 中间件函数  | 签名 `async def (request, call_next)`，必须是异步函数；可传多个              |

## 返回值

返回一个占位对象，只能作为类属性使用（通常命名为 `_`）；框架在解析类视图时收集该层中间件记录。多个中间件组成洋葱模型，**后传入的在外层**。

## 示例

在 `await call_next(request)` 的前后各打印一行，可以直观看到中间件的执行顺序：

```python
from collections.abc import Callable

from fastapi import Request
from fastapi_boot.core import (
    Controller, Get, provide_app, use_http_middleware,
)


async def mw_1(request: Request, call_next: Callable):
    print('mw1 before')
    resp = await call_next(request)  # 在此处进入内层中间件与接口
    print('mw1 after')
    return resp


async def mw_2(request: Request, call_next: Callable):
    print('mw2 before')
    resp = await call_next(request)
    print('mw2 after')
    return resp


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(mw_1, mw_2)  # 后传入的 mw_2 在外层

    @Get()
    def ping(self):
        print('endpoint')
        return 'ok'


app = provide_app(controllers=[MiddlewareController])
```

请求一次 `GET /middleware`，控制台依次输出：

```text
mw2 before
mw1 before
endpoint
mw1 after
mw2 after
```

## 执行顺序：洋葱模型

传入多个中间件时，**后传入的在外层**：

```text
request → m2 前 → m1 前 → endpoint → m1 后 → m2 后 → response
```

中间件是洋葱模型，每个中间件都在 `await call_next(request)` 处把执行权交给下一层：

```text
request
  └─ mw2 before        # await 之前：按传入顺序的逆序执行（后传入的外层先进入）
      └─ mw1 before
          └─ endpoint
      mw1 after        # await 之后：按传入顺序执行（内层先返回，外层最后收尾）
  └─ mw2 after
response
```

- **`await` 之前**（请求进入方向）：后传入的中间件先执行，即 `mw_2 → mw_1`；
- **`await` 之后**（响应返回方向）：顺序反过来，即 `mw_1 → mw_2`，此时拿到的 `resp` 是内层处理后的响应。

因此请求前的逻辑（鉴权、记录开始时间）放在 `await` 之前，响应后的逻辑（写日志、统一包装）放在 `await` 之后。

## 实现原理

- `use_http_middleware` 返回携带中间件记录的占位对象，只能作为类属性声明；框架解析类视图时收集**本层**的记录，同时记录本层直接定义接口的 `(最终路径, 请求方法)`。
- `provide_app` 时按层把记录挂载到 app 上：每个含中间件的层注册一个 `app.middleware('http')` 包装器；请求到来时去掉 `root_path`，用 `(路径, 方法)` 精确匹配，未命中则直接放行。
- 命中后按传入顺序逐层包裹 `call_next`，因此后传入的中间件位于外层，形成洋葱模型。

## 与原生中间件的区别

|              | 原生中间件                                | `use_http_middleware`                          |
| ------------ | ----------------------------------------- | ---------------------------------------------- |
| 生效范围     | 整个 app，404 等未匹配请求也会经过        | 只拦截本层声明过的接口                         |
| 声明位置     | `app.add_middleware`                      | 类属性                                         |
| 注册时机     | 需要先有 app                              | 写类属性，`provide_app` 时统一挂载             |

全局关注点（CORS、GZip、通用访问日志）直接写在 `provide_app` 返回的 app 上，两者共存、互不冲突：

```python
from fastapi.middleware.cors import CORSMiddleware
from fastapi_boot.core import provide_app

app = provide_app(controllers=[MiddlewareController])
app.add_middleware(CORSMiddleware, allow_origins=['*'])
```

## 作用范围：按层隔离

中间件只作用于**声明所在类直接定义**的接口，与 `use_dep` 一样按层隔离：Controller 层的中间件不会拦截嵌套 `@Prefix` 块内定义的接口，`@Prefix` 块内声明的中间件也只拦截该块内直接定义的接口。每层建议只声明一次，多个函数一次传入。完整示例见[中间件指南：作用范围](/guide/middleware#作用范围按层隔离)。

## 匹配规则

层 HTTP 中间件按**最终路径 + 请求方法**精确匹配，且不区分路由属于哪个 Controller。有三个注意点：

1. **带路径参数的路由当前不生效（已知限制）**。例如路由 `/user/{name}`，实际请求 `/user/abc` 时匹配不上，中间件被静默跳过（路由本身正常）；静态路径（如 `/user/all`）正常。

   规避：参数化路由改用 FastAPI 原生的 `dependencies=[Depends(...)]`，或在 app 上注册全局中间件并自行判断路径。

2. **重复的 `url + method` 会双重生效**。两个块拼出相同路径时，双方中间件都会执行。请保证同一路径方法只声明一处。

3. **子应用按内部路径匹配**。`app.mount` 挂载的子应用会去掉挂载前缀再匹配，静态路径不受影响；动态路径的限制同样适用。

> 查询字符串不参与匹配。WebSocket 中间件按连接生效，参数化 WS 路由也正常，见 [use_ws_middleware](/api/middleware/ws#注意)。

## 注意

- 仅作用于本层声明过的接口，按最终路径与方法匹配后包裹；全局中间件请直接用 `app.add_middleware`。
- 动态路径（`{param}`）模板与实际路径不相等时不命中；重复 `url + method` 会叠加。详见上文[匹配规则](#匹配规则)。
- WebSocket 中间件使用 `use_ws_middleware`，只包裹发送方向，见 [use_ws_middleware](/api/middleware/ws)。
````

#### `website/docs/zh/api/middleware/ws.md`

- 状态：新增，改动 +70 / -0

````markdown
# use_ws_middleware

声明本层 WebSocket 中间件。快速上手见 [中间件指南](/guide/middleware#websocket-中间件)。

## 签名

```python
use_ws_middleware(
    *dispatches: Callable[[WebSocket, Callable[[WebSocket], Awaitable[None]]], Any],
    only_message: bool = False,
)
```

## 参数

| 参数           | 类型        | 默认值  | 说明                                                                 |
| -------------- | ----------- | ------- | -------------------------------------------------------------------- |
| `dispatches`   | 中间件函数  | —       | 签名 `async def (websocket, call_next)`；多个时后传入的在外层       |
| `only_message` | `bool`      | `False` | `False`：连接、发送、断开等全部事件；`True`：只有发送消息时进入       |

## 返回值

返回占位对象，只能作为类属性使用；框架在解析类视图时收集并包装 WebSocket 发送方向。多个中间件组成洋葱模型，**后传入的在外层**。

## 示例

```python
from collections.abc import Callable, Coroutine

from fastapi import WebSocket
from fastapi_boot.core import (
    Controller, WS, provide_app, use_ws_middleware,
)


async def ws_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    # 只在服务端发送消息时进入；accept / close 直接放行
    await call_next(websocket)


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(ws_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)


app = provide_app(controllers=[ChatController])
```

## 实现原理

- `use_ws_middleware` 返回携带 WS 中间件记录的占位对象，只能作为类属性声明；框架解析类视图时收集**本层**记录。
- 连接处理进入本层 endpoint 时，框架逐层包装 `websocket.send`；多个中间件同样后传入的在外层，`await call_next(websocket)` 之前执行发送前逻辑，之后执行发送后逻辑。
- `only_message=True` 时只有 `websocket.send` 事件会进入中间件，`accept`、`close` 等事件直接放行。

## 注意

- 只包装 WebSocket 的**发送方向**（服务端发出的帧），不拦截 `receive_*` 入站消息；入站校验请在 endpoint 循环内自行处理。
- `only_message=False`（默认）时连接（`accept`）、发送消息、断开（`close`）等全部事件都会进入中间件；`only_message=True` 时只有**发送消息**时进入，连接、断开等事件直接放行。
- 仅作用于本层声明过的 WebSocket 接口，与 `use_dep` 一样按层隔离；嵌套 `@Prefix` 块内声明的中间件互不影响。
- 与原生中间件不同：原生中间件通过 `app.add_middleware` 作用于整个 app；`use_ws_middleware` 声明在类属性上，框架解析类视图时收集记录，并在 endpoint 被调用时包装发送方向，只拦截本层接口。
- WebSocket 中间件按连接生效，不按 HTTP 的 `最终路径 + 方法` 精确匹配，因此参数化 WS 路由（如 `/chat/{id}`）也能正常命中，不受 [HTTP 中间件匹配规则](/api/middleware/http#匹配规则) 中动态路径限制的影响。
````

#### `website/docs/zh/api/routing/common-parameters.md`

- 状态：新增，改动 +89 / -0

````markdown
# 路由装饰器通用参数

`Get` / `Post` / `Put` / `Delete` / `Head` / `Patch` / `Trace` / `Options` / `Req` 的参数与 FastAPI 路由参数一致，未知参数会原样透传给 `APIRoute`。本文是这些装饰器的完整参数总表；各 HTTP 方法页只说明方法差异。

## 参数

| 参数                                           | 类型                                      | 默认值                       | 说明                                             |
| ---------------------------------------------- | ----------------------------------------- | ---------------------------- | ------------------------------------------------ |
| `path`                                         | `str`                                     | `''`                         | 路由路径，遵循 Starlette 语法，如 `/{item_id}`   |
| `methods`                                      | `list[str]`                               | `['GET']`                    | 仅 `Req` 可显式指定；HTTP 方法装饰器固定          |
| `response_model`                               | `type \| None`                            | `None`                       | 响应模型，用于出参过滤与 OpenAPI 文档            |
| `status_code`                                  | `int \| None`                             | `None`                       | 响应状态码                                       |
| `tags`                                         | `list[str \| Enum] \| None`               | `[]`                         | OpenAPI 标签                                     |
| `dependencies`                                 | `Sequence[Depends] \| None`               | `None`                       | 路由级原生 FastAPI 依赖                           |
| `summary`                                      | `str \| None`                             | `None`                       | 接口摘要                                         |
| `description`                                  | `str \| None`                             | `None`                       | 接口详细描述                                     |
| `response_description`                          | `str`                                     | `'Successful Response'`      | 响应描述                                         |
| `responses`                                    | `dict[int \| str, dict] \| None`          | `None`                       | 额外响应声明                                     |
| `deprecated`                                   | `bool \| None`                            | `None`                       | 是否标记废弃                                     |
| `operation_id`                                 | `str \| None`                             | `None`                       | OpenAPI operationId                             |
| `response_model_include` / `exclude`          | `IncEx \| None`                           | `None`                       | 响应字段包含/排除                                 |
| `response_model_by_alias`                       | `bool`                                    | `True`                       | 是否按别名序列化                                 |
| `response_model_exclude_unset`                 | `bool`                                    | `False`                      | 排除未显式设置的字段                             |
| `response_model_exclude_defaults`              | `bool`                                    | `False`                      | 排除等于默认值的字段                             |
| `response_model_exclude_none`                   | `bool`                                    | `False`                      | 排除值为 `None` 的字段                           |
| `include_in_schema`                            | `bool`                                    | `True`                       | 是否出现在接口文档中                             |
| `response_class`                               | `type[Response]`                          | `Default(JSONResponse)`      | 默认响应类                                       |
| `name`                                         | `str \| None`                             | `None`                       | 路由名称，用于 `url_path_for`                    |
| `callbacks`                                    | `list[BaseRoute] \| None`                 | `None`                       | OpenAPI 回调路由                                 |
| `openapi_extra`                                | `dict[str, Any] \| None`                  | `None`                       | OpenAPI 扩展字段                                 |
| `generate_unique_id_function`                  | `Callable[[APIRoute], str]`               | `Default(generate_unique_id)`| operationId 生成器                               |
| `strict_content_type`                          | `bool`                                    | `Default(True)`              | 请求未带 `Content-Type` 时是否严格拒绝按 JSON 解析 body，默认 `True`；未显式设置时继承上层 |
| `max_body_size`                                | `int \| None`                             | `None`                       | 请求体大小上限（字节）；`None` 表示不限/继承，`0` 仅允许空 body，超限返回 **413** |
| `form_limits`                                  | `Any`                                     | `None`                       | 表单解析限制 dict：`max_fields` / `max_files` / `max_part_size`，超限返回 **400** |

`Controller` 实例上的 `.get(...)` / `.api_route(...)` 还额外支持 `route_class_override`（自定义 `APIRoute`）。

## 路由顺序与匹配

- 同一层内按**类中方法的声明顺序**注册，FastAPI 也按注册顺序匹配。静态路径要写在动态路径前面，否则 `/{name}` 会先匹配 `/all`：

```python
@Controller('/user')
class UserController:
    @Get('/all')          # 先注册 /user/all
    def get_all(self):
        return []

    @Get('/{name}')       # 再注册 /user/{name}
    def get_by_name(self, name: str):
        return name
```

- 不同 Controller / `@Prefix` 块最终都挂到同一个 app，注册顺序取决于 `provide_app(controllers=[...])` 的列表顺序；存在路径覆盖风险时，把更具体的路由放前面。
- 避免在不同视图里重复声明相同的 `url + method`，先注册者先生效，且层中间件会在多条重复路由上叠加。

## 返回值

装饰器返回**原函数本身**，不修改函数签名；它只把路由配置记录到函数上。类视图与模块顶层函数的路由在 `provide_app(...)` 时挂载；链式调用在装饰时先挂到 `Controller` 实例，再由 `provide_app` 把它包含进 app。

## 实现原理

- 装饰器只把路由配置记录到函数上并返回原函数，不改变函数签名。
- 类视图方法由 `provide_app(controllers=[...])` 统一挂载；模块顶层函数也必须传入 `provide_app(controllers=[...])` 才会挂载。
- 链式调用（如 `@Controller('/api').get('/ping')`）在装饰时先挂到 Controller 实例，再由 `provide_app` 把它包含进 app。
- 未知关键字参数原样透传给 `APIRoute`。

## 示例

```python
@Get('/users', response_model=list[UserVO], tags=['用户'], summary='查询全部用户')
async def list_users():
    ...
```

请求体限制参数可写在方法装饰器上（只作用于该路由）或 `Controller(...)` 上（作用于整组路由）：

```python
@Controller('/upload', max_body_size=10 * 1024 * 1024)
class UploadController:
    @Post('/form', form_limits={'max_fields': 20, 'max_files': 5})
    async def upload(self):
        ...
```

## 注意

- 路径参数写法遵循 Starlette，如 `/{item_id}`；动态段与中间件路径匹配存在已知限制，见[中间件匹配规则](/guide/middleware#匹配规则)。
- 路由级请求体限制参数未设置时继承 Controller / app 的配置，路由级显式设置可覆盖。
````

#### `website/docs/zh/api/routing/delete.md`

- 状态：新增，改动 +76 / -0

````markdown
# Delete

注册 `DELETE` 方法路由的装饰器。

## 签名

```python
Delete(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').delete('/{user_id}')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Delete, provide_app


@Controller('/users')
class UserController:
    @Delete('/{user_id}', status_code=204)
    async def delete_user(self, user_id: int):
        return None


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Delete, provide_app


@Delete('/users/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').delete('/{user_id}', status_code=204)
async def delete_user(user_id: int):
    return None


app = provide_app(controllers=[delete_user])
```

最终路径为 `/users/{user_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
````

#### `website/docs/zh/api/routing/get.md`

- 状态：新增，改动 +83 / -0

````markdown
# Get

注册 `GET` 方法路由的装饰器。

## 签名

```python
Get(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)（`response_model`、`tags`、`dependencies`、`status_code`、`max_body_size` 等），与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**，不改变其签名；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/api').get('/ping')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, provide_app


class UserVO(BaseModel):
    id: int
    name: str


@Controller('/users')
class UserController:
    @Get('/{user_id}', response_model=UserVO, tags=['用户'])
    async def get_user(self, user_id: int):
        return UserVO(id=user_id, name='张三')


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
async def ping():
    return {'msg': 'pong'}


app = provide_app(controllers=[ping])
```

最终路径为 `/api/ping`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 需要多个 HTTP 方法时使用 [Req](./req)。
````

#### `website/docs/zh/api/routing/head.md`

- 状态：新增，改动 +77 / -0

````markdown
# Head

注册 `HEAD` 方法路由的装饰器。

## 签名

```python
Head(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').head('/{user_id}')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Head, provide_app


@Controller('/users')
class UserController:
    @Head('/{user_id}')
    async def head_user(self, user_id: int):
        # HEAD 响应只返回响应头，不发送 body
        return None


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Head, provide_app


@Head('/users/{user_id}')
async def head_user(user_id: int):
    return None


app = provide_app(controllers=[head_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').head('/{user_id}')
async def head_user(user_id: int):
    return None


app = provide_app(controllers=[head_user])
```

最终路径为 `/users/{user_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
````

#### `website/docs/zh/api/routing/options.md`

- 状态：新增，改动 +77 / -0

````markdown
# Options

注册 `OPTIONS` 方法路由的装饰器。

## 签名

```python
Options(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').options('')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Options, provide_app


@Controller('/users')
class UserController:
    @Options()
    async def options_users(self):
        return {'allow': 'GET, POST'}


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Options, provide_app


@Options('/users')
async def options_users():
    return {'allow': 'GET, POST'}


app = provide_app(controllers=[options_users])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').options('')
async def options_users():
    return {}


app = provide_app(controllers=[options_users])
```

最终路径为 `/users`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 跨域预检请求通常由 Starlette/FastAPI 的 CORS 中间件自动处理，无需手写 OPTIONS 路由。
````

#### `website/docs/zh/api/routing/patch.md`

- 状态：新增，改动 +87 / -0

````markdown
# Patch

注册 `PATCH` 方法路由的装饰器。

## 签名

```python
Patch(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').patch('/{user_id}')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None
    age: int | None = None


@Controller('/users')
class UserController:
    @Patch('/{user_id}')
    async def patch_user(self, user_id: int, body: UserPatch):
        return {'id': user_id, **body.model_dump(exclude_unset=True)}


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from pydantic import BaseModel
from fastapi_boot.core import Patch, provide_app


class UserPatch(BaseModel):
    name: str | None = None


@Patch('/users/{user_id}')
async def patch_user(user_id: int, body: UserPatch):
    return {'id': user_id, 'name': body.name}


app = provide_app(controllers=[patch_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').patch('/{user_id}')
async def patch_user(user_id: int):
    return {'id': user_id}


app = provide_app(controllers=[patch_user])
```

最终路径为 `/users/{user_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
````

#### `website/docs/zh/api/routing/post.md`

- 状态：新增，改动 +88 / -0

````markdown
# Post

注册 `POST` 方法路由的装饰器。

## 签名

```python
Post(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)（`response_model`、`tags`、`dependencies`、`status_code`、`max_body_size` 等），与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**，不改变其签名；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').post('')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Post, provide_app


class UserCreate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Post(status_code=201)  # 路径为 ''，最终是 POST /users
    async def create_user(self, body: UserCreate):
        return {'id': 1, **body.model_dump()}


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from pydantic import BaseModel
from fastapi_boot.core import Post, provide_app


class UserCreate(BaseModel):
    name: str


@Post('/users', status_code=201)
async def create_user(body: UserCreate):
    return {'name': body.name}


app = provide_app(controllers=[create_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').post('', status_code=201)
async def create_user():
    return {'id': 1}


app = provide_app(controllers=[create_user])
```

最终路径为 `/users`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 请求体默认按 JSON 解析，`Content-Type` 校验受 `strict_content_type` 控制。
````

#### `website/docs/zh/api/routing/put.md`

- 状态：新增，改动 +87 / -0

````markdown
# Put

注册 `PUT` 方法路由的装饰器。

## 签名

```python
Put(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`，支持 Starlette 路径参数 `/{item_id}`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/users').put('/{user_id}')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Put, provide_app


class UserUpdate(BaseModel):
    name: str
    age: int


@Controller('/users')
class UserController:
    @Put('/{user_id}')
    async def update_user(self, user_id: int, body: UserUpdate):
        return {'id': user_id, **body.model_dump()}


app = provide_app(controllers=[UserController])
```

### 模块顶层函数（单独使用）

```python
from pydantic import BaseModel
from fastapi_boot.core import Put, provide_app


class UserUpdate(BaseModel):
    name: str


@Put('/users/{user_id}')
async def update_user(user_id: int, body: UserUpdate):
    return {'id': user_id, 'name': body.name}


app = provide_app(controllers=[update_user])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/users').put('/{user_id}')
async def update_user(user_id: int):
    return {'id': user_id}


app = provide_app(controllers=[update_user])
```

最终路径为 `/users/{user_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
````

#### `website/docs/zh/api/routing/req.md`

- 状态：新增，改动 +85 / -0

````markdown
# Req

通用 HTTP 路由装饰器，用 `methods` 指定一个或多个 HTTP 方法。

## 签名

```python
Req(
    path: str = '',
    methods: list[str] = ['GET'],
    **kwargs,
)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

| 参数      | 类型                  | 默认值    | 说明                                   |
| --------- | --------------------- | --------- | -------------------------------------- |
| `path`    | `str`                 | `''`      | 路由路径                               |
| `methods` | `list[str]`           | `['GET']` | 允许的 HTTP 方法；可传多个             |
| 其余参数  | —                     | —         | 见[路由装饰器通用参数](./common-parameters) |

## 返回值

装饰器返回**原函数**；传入多个 `methods` 时，会为每个方法注册一条同路径路由，路由配置由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/items').api_route(...)` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。传入多个 `methods` 时，会为每个方法注册一条同路径路由；通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Req, provide_app


@Controller('/items')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    async def handle(self, item_id: int):
        return {'id': item_id}


app = provide_app(controllers=[ItemController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Req, provide_app


@Req('/items/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/items').api_route('/{item_id}', methods=['GET', 'DELETE'])
async def handle(item_id: int):
    return {'id': item_id}


app = provide_app(controllers=[handle])
```

最终路径为 `/items/{item_id}`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- `methods` 未指定时默认 `['GET']`。
- 与 `Get` 等固定方法装饰器不同，`Req` 不限制方法数量。
- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
````

#### `website/docs/zh/api/routing/trace.md`

- 状态：新增，改动 +77 / -0

````markdown
# Trace

注册 `TRACE` 方法路由的装饰器。

## 签名

```python
Trace(path: str = '', **kwargs)
```

`kwargs` 为[路由装饰器通用参数](./common-parameters)，与 FastAPI 路由参数一致。

## 参数

- `path`：路由路径，默认 `''`。
- 其余参数见 [路由装饰器通用参数](./common-parameters)。

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/debug').trace('/trace')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。通用参数与透传规则见[路由装饰器通用参数](./common-parameters)。

## 示例

### 作为 Controller 方法

```python
from fastapi_boot.core import Controller, Trace, provide_app


@Controller('/debug')
class DebugController:
    @Trace('/trace')
    async def trace_endpoint(self):
        return {'method': 'TRACE'}


app = provide_app(controllers=[DebugController])
```

### 模块顶层函数（单独使用）

```python
from fastapi_boot.core import Trace, provide_app


@Trace('/debug/trace')
async def trace_endpoint():
    return {'method': 'TRACE'}


app = provide_app(controllers=[trace_endpoint])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/debug').trace('/trace')
async def trace_debug():
    return 'trace'


app = provide_app(controllers=[trace_debug])
```

最终路径为 `/debug/trace`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 部分 HTTP 客户端与代理默认不允许 `TRACE`，实际可用性取决于部署链路。
````

#### `website/docs/zh/api/routing/websocket.md`

- 状态：新增，改动 +93 / -0

````markdown
# WebSocket（别名 WS）

注册 WebSocket 路由的装饰器，`WS` 是 `WebSocket` 的导出别名。

## 签名

```python
WebSocket(
    path: str = '',
    name: str | None = None,
    dependencies: Sequence[Depends] | None = None,
)
```

## 参数

| 参数           | 类型                          | 默认值   | 说明                               |
| -------------- | ----------------------------- | -------- | ---------------------------------- |
| `path`         | `str`                         | `''`     | WebSocket 路径                     |
| `name`         | `str \| None`                 | `None`   | 路由名称                           |
| `dependencies` | `Sequence[Depends] \| None`    | `None`   | 路由级原生 FastAPI 依赖            |

## 返回值

装饰器返回**原函数**；路由配置记录在函数上，由 `provide_app` 统一挂载（类视图）或通过 `Controller` 链式调用挂载。

## 实现原理

装饰器只把路由配置记录在函数上并返回原函数本身，不改变函数签名；类视图中的方法由 `provide_app(controllers=[...])` 统一挂载，模块顶层函数也必须传入 `provide_app(controllers=[...])`；链式调用 `@Controller('/chat').websocket('/channel')` 在装饰时先挂到 Controller 实例，再由 `provide_app` 包含进 app。WebSocket 只接受 `path`、`name`、`dependencies` 三个参数，不使用 HTTP 路由的通用参数。

## 示例

### 作为 Controller 方法

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, provide_app


@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        await websocket.send_json({'msg': 'hello'})
        await websocket.close()


app = provide_app(controllers=[ChatController])
```

### 模块顶层函数（单独使用）

```python
from fastapi import WebSocket
from fastapi_boot.core import WS, provide_app


@WS('/ws')
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[ws_endpoint])
```

### 链式写法（挂在 Controller 实例上）

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, provide_app


@Controller('/chat').websocket('/channel')
async def channel(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({'msg': 'hello'})
    await websocket.close()


app = provide_app(controllers=[channel])
```

最终路径为 `/chat/channel`。链式写法装饰的是普通函数（没有 `self`），不能使用类级 `use_dep`、中间件与类属性注入；`Controller(...)` 上的 `tags` 等参数同样生效。三种写法的选择见[路由与视图](/guide/routing#三种视图怎么选)。

## 注意

- 用于类视图方法时，方法需放在 `@Controller` 类中；用于模块顶层函数时，函数必须传入 `provide_app(controllers=[...])`。
- 参数只有 `path`、`name`、`dependencies`，不支持 HTTP 路由的通用参数（如 `response_model`、`tags`）。
- WebSocket 中间件在连接处理时包装发送方向，见[中间件](/guide/middleware#websocket-中间件)。
- WS 路由不会注册为 MCP 工具；在 WS 端点上叠加 `MCPTool` 会产生 `invalid MCP decorator usage` 警告（设计如此）。
````

#### `website/docs/zh/api/tortoise/delete.md`

- 状态：新增，改动 +64 / -0

````markdown
# Delete

`Insert` 的子类，用于删除语句，固定返回受影响行数，从 `fastapi_boot.tortoise_utils` 直接以 `Delete` 导出。

## 签名

```python
Delete(sql: str, connection_name: str = 'default')
Delete.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Delete

rows = await (
    Delete('delete from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. 顶层函数装饰器

```python
@Delete('delete from {table} where id={id}').fill(table='user')
async def delete_user(id: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Delete('delete from {table} where name={name}').fill(table='user')
    async def delete_by_name(self, name: str) -> int:
        ...
```

## 实现原理

- `Delete` 是 `Insert` 的子类，继承其执行流程：复用 `Sql` 的解析与参数化绑定，并固定取结果元组第一项作为受影响行数。
- 异常行为同 [Sql](./sql#实现原理)。

## 注意

- 用法与 [Insert](./insert) 相同；业务值参数化绑定，`.fill` 只用于表名等结构占位符，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
- 与 `fastapi_boot.core.Delete`（HTTP DELETE 路由装饰器）不是同一个类，按导入路径区分；同一文件需要同时使用两者时，可自行起别名（如 `from fastapi_boot.tortoise_utils import Delete as SqlDelete`）。
````

#### `website/docs/zh/api/tortoise/insert.md`

- 状态：新增，改动 +65 / -0

````markdown
# Insert

`Sql` 的子类，用于插入语句，固定返回受影响行数。

## 签名

```python
Insert(sql: str, connection_name: str = 'default')
Insert.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Insert

rows = await (
    Insert('insert into {table} (name, age) values ({name}, {age})')
    .fill(table='user')
    .execute(name='foo', age=20)
)
```

### 2. 顶层函数装饰器

```python
@Insert('insert into {table} (name, age) values ({name}, {age})').fill(table='user')
async def insert_user(name: str, age: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # {dto.name} 引用方法参数 dto 的属性
    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(table='user')
    async def create(self, dto: UserDTO) -> int:
        ...
```

## 实现原理

- `Insert` 是 `Sql` 的子类，复用 `Sql` 的 SQL 解析、占位符填充与参数化绑定流程。
- 装饰器包装与 `execute(**kwds)` 都只取 `Sql` 返回元组中的第一项（影响行数），丢弃结果行；函数返回注解不参与结果转换。
- 异常行为同 [Sql](./sql#实现原理)：连接未初始化、占位符表达式求值失败或数据库执行异常都会向上抛出。

## 注意

- 业务值通过 `execute(**kwds)` 参数化绑定；表名等结构占位符才使用 `.fill`，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
````

#### `website/docs/zh/api/tortoise/select.md`

- 状态：新增，改动 +84 / -0

````markdown
# Select

`Sql` 的子类，查询结果按返回注解或 `expect` 映射为模型。

## 签名

```python
Select(sql: str, connection_name: str = 'default')
Select.execute(expect: type | None = None, /, **kwds)
```

`expect` 仅限位置参数。

## 参数

| 参数               | 类型           | 默认值      | 说明                                                       |
| ------------------ | -------------- | ----------- | ---------------------------------------------------------- |
| `sql`              | `str`          | —           | 同 [Sql](./sql)                                            |
| `connection_name`  | `str`          | `'default'` | Tortoise 连接名                                            |
| `expect`           | `type \| None` | `None`      | 非装饰器用法时期望的返回类型：`BaseModel`/`Model` 或其 `list[...]` |
| `**kwds`           | —              | —           | 填充 `{...}` 占位符的值，参数化绑定                        |

## 返回值

由注解或 `expect` 决定：

| 注解 / `expect`                  | 返回值                                              |
| -------------------------------- | --------------------------------------------------- |
| 省略、`list`、`list[dict]`       | `list[dict]`                                        |
| `T`（`BaseModel` / `Model`）     | `T` 或 `None`；多条结果取第一条并发出告警            |
| `list[T]`                        | `list[T]`（无结果时为 `[]`）                        |

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Select

# expect 必须位置传参；单条返回 UserVO 或 None
user = await (
    Select('select * from {table} where id={id}')
    .fill(table='user')
    .execute(UserVO, id=1)
)
```

### 2. 顶层函数装饰器

```python
@Select('select * from {table} where age>{age}').fill(table='user')
async def query_users(age: int) -> list[UserVO]:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    # 占位符可引用方法参数、self 及参数属性，如 {dto.age}、{self.name}
    @Select('select * from {table} where age>{age}').fill(table='user')
    async def older_than(self, age: int) -> list[UserVO]:
        ...
```

## 实现原理

- `Select` 继承 `Sql`，在装饰时读取函数的 `return` 注解；直接调用 `execute(expect, ...)` 时把 `expect` 作为临时函数的 `return` 注解，因此两种写法的映射逻辑一致。
- 先复用 `Sql` 的参数绑定与执行流程拿到 `list[dict]` 结果，再按注解映射：
  - 注解省略、`list` 或 `list[dict]`：直接返回 `list[dict]`；
  - `list[T]`：逐条构造 `T(**row)`，无结果时返回 `[]`；
  - `T`（`BaseModel` / `Model`）：有结果时返回 `T(**rows[0])`，无结果时返回 `None`；若结果多于一条会发出告警并只取第一条。
- 异常行为：返回注解为联合类型（`T | None` / `Optional[T]`）时运行时抛 `TypeError`；SQL 解析、占位符求值与数据库异常行为同 [Sql](./sql#实现原理)。

## 注意

- 单行类型但查到多条时，会 `warn` 并只返回第一条；未查到时返回 `None`。
- 返回注解必须是具体类型（`UserVO` 或 `list[UserVO]`），**不要写 `UserVO | None` 或 `Optional[UserVO]`**，否则运行时会抛 `TypeError`；是否为 `None` 由运行时结果决定。
- `.fill` 与 SQL 占位符规则同 [Sql](./sql)：`fill` 禁止用于用户输入。
````

#### `website/docs/zh/api/tortoise/sql.md`

- 状态：新增，改动 +108 / -0

````markdown
# Sql

执行原生 SQL，支持直接调用、顶层函数装饰器与 DAO 方法装饰器三种写法。使用前需安装 Tortoise 可选依赖并完成初始化。

## 签名

```python
Sql(sql: str, connection_name: str = 'default')
```

## 参数

| 参数               | 类型  | 默认值      | 说明                                                                       |
| ------------------ | ----- | ----------- | -------------------------------------------------------------------------- |
| `sql`              | `str` | —           | 原始 SQL，用 `{表达式}` 占位，表达式以函数参数（含 `self`）求值，支持 `{dto.id}`、`{arr[0]}`、`{age + 1}` 等 |
| `connection_name`  | `str` | `'default'` | Tortoise 连接名                                                            |

实例方法：

| 方法                | 说明                                                         |
| ------------------- | ------------------------------------------------------------ |
| `fill(**kwds)`      | 直接字符串替换占位符，仅用于表名、字段名等结构，返回自身便于链式 |
| `execute(**kwds)`   | 直接执行，业务值按参数化查询绑定，返回 `tuple[int, list[dict]]` |
| `__call__(func)`    | 装饰函数/方法，占位符从实参取值（支持 `{dto.id}` 表达式）     |

## 返回值

- `await execute(...)` / 被装饰函数：固定返回 `tuple[int, list[dict]]`，即**影响行数**与**结果行列表**（SQLite 结果会转为 `dict`）。
- `fill(...)`：返回 `self`，可继续链式调用。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`；`fill` 只用于表名等结构占位符。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Sql

rows, result = await (
    Sql('select * from {table} where id={id}')
    .fill(table='user')
    .execute(id=1)
)
```

### 2. 顶层函数装饰器

```python
@Sql('select * from {table} where id={id}').fill(table='user')
async def get_user_by_id(id: int):
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Sql('select * from {table} where name={name}').fill(table='user')
    async def get_by_name(self, name: str):
        ...
```

> **SQL 解析时机**：占位符与数据库方言（SQLite `?`、MySQL `%s`、PostgreSQL `$1`）在首次调用时解析，`Sql` / `Select` / `Insert` / `Update` / `Delete` 均可直接在模块顶层装饰；Tortoise 初始化见[安装与初始化](/guide/tortoise#安装与初始化)。

## 参数绑定与安全

`{...}` 有两种填充方式：

| 写法 | 是否参数化 | 适合 |
| --- | --- | --- |
| `.fill(**kwargs)` | 否，直接字符串替换 | 表名、字段名、ORDER BY 列等结构 |
| 函数参数 / `execute(**kwds)` | 是，驱动绑定 | 用户输入、动态条件 |

> **只有确定的 SQL 结构才允许 `fill`；任何用户/请求带来的业务值一律走函数参数或 `execute` 的参数化绑定。** `fill` 不做转义：

```python
# ❌ name 来自用户，直接拼接（fill 不做转义）
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ 直接调用：name 走 execute 参数化绑定
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ 函数/方法装饰器：{name} 从函数参数取值，同样走参数化绑定
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO 方法装饰器同理，`{name}` 取方法参数（如 `async def get_by_name(self, name: str)`），不要改用 `fill(name=...)`。

`.fill()` 必须在首次装饰/执行之前调用，之后再改 `{...}` 不会生效。

## 实现原理

- `Sql` 构造时保存 `strip()` 后的 SQL，并用正则匹配 `{...}` 占位符；**首次调用**（装饰器包装或 `execute`）时才把 `{...}` 按数据库方言替换为占位符（SQLite `?`、MySQL/PG `%s`、PostgreSQL 再转为 `$1`、`$2`…），之后复用已格式化的 SQL，不会重复解析。
- `fill` 直接用 `str.replace` 替换结构占位符；业务值由函数参数或 `execute(**kwds)` 收集，占位符表达式（如 `dto.id`、`self.name`、`age + 1`、`ids[0]`）以函数/方法参数（含 `self`）为命名空间用 `eval` 求值（可写任意 Python 表达式，访问不到模块级全局变量），结果作为参数列表传给 Tortoise 连接的 `execute_query`，由驱动做参数化绑定。
- `execute(**kwds)` 内部借助临时函数签名复用与装饰器相同的执行路径，因此直接调用与装饰器写法行为一致。
- 返回值来自 Tortoise `execute_query` 的 `(影响行数, 结果行)`；SQLite 下结果行会逐条转为 `dict`。
- 异常行为：Tortoise 连接未初始化或 `connection_name` 不存在时由 Tortoise 抛错；占位符表达式引用不存在的参数或求值失败时会抛异常；数据库执行异常原样向上抛出。

## 注意

- `{...}` 占位符会按数据库方言自动转换为占位符（SQLite `?`、MySQL/PG `%s`、PostgreSQL `$1`…），执行时值走参数化绑定，可防注入。
- `.fill` 是无转义的直接替换，**禁止用于用户输入**，只能用于表名、字段名等结构。
- `Select` 的返回值映射规则见 [Select](/api/tortoise/select)；`Insert` / `Update` / `Delete` 始终返回受影响行数，见 [Insert](/api/tortoise/insert)。
````

#### `website/docs/zh/api/tortoise/update.md`

- 状态：新增，改动 +63 / -0

````markdown
# Update

`Insert` 的子类，用于更新语句，固定返回受影响行数。

## 签名

```python
Update(sql: str, connection_name: str = 'default')
Update.execute(**kwds) -> int
```

## 参数

与 [Sql](./sql) 完全一致：`sql`、`connection_name`，以及 `fill(**kwds)` / `execute(**kwds)` 的占位符规则。

## 返回值

始终返回 `int`（受影响行数），忽略函数返回注解。

## 示例

以下示例假设已完成 [Tortoise 初始化](/guide/tortoise#安装与初始化)，表名为 `user`。

### 1. 直接调用（非装饰器）

```python
from fastapi_boot.tortoise_utils import Update

rows = await (
    Update('update {table} set age={age} where id={id}')
    .fill(table='user')
    .execute(age=21, id=1)
)
```

### 2. 顶层函数装饰器

```python
@Update('update {table} set age={age} where id={id}').fill(table='user')
async def update_age(id: int, age: int) -> int:
    ...
```

### 3. DAO 类方法装饰器

```python
from fastapi_boot.core import Injectable

@Injectable
class UserDao:
    @Update('update {table} set age={dto.age} where name={dto.name}').fill(table='user')
    async def update_by_dto(self, dto: UserDTO) -> int:
        ...
```

## 实现原理

- `Update` 是 `Insert` 的子类，继承其执行流程：复用 `Sql` 的解析与参数化绑定，并固定取结果元组第一项作为受影响行数。
- 异常行为同 [Sql](./sql#实现原理)。

## 注意

- 用法与 [Insert](./insert) 相同；业务值参数化绑定，`.fill` 只用于结构占位符，且 `.fill()` 必须在首次装饰/执行前调用（见 [Sql](./sql#参数绑定与安全)）。
````

#### `website/docs/zh/examples/index.mdx`

- 状态：新增，改动 +19 / -0

```mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

下面是一个完整的可运行示例，覆盖框架的主要能力：

- 三种视图写法（顶层 FBV、链式 FBV、CBV）、`@Req`、多层 `@Prefix` 嵌套与 `@Prefix()` 分层隔离
- 依赖注入：`@Injectable`（含命名注册）、`@Bean`、`inject`、类属性/构造注入与 `use_dep`
- HTTP / WebSocket 中间件，以及 `@Prefix` 块内中间件的按层隔离
- 子应用 `mount`、`RegisterTortoise` lifespan、自定义 FastMCP 实例
- MCP 工具集中在 `mcp` 目录（`@MCPTool` 与原生 `@mcp.tool`）
- Tortoise 原生 SQL：`Sql`、`Select`、`Insert`、`Update`、`Delete`、参数化绑定与返回映射
- 所有 HTTP 接口统一使用 `BaseResp` 包装并声明 `response_model`

该项目同时是仓库的测试夹具，入口为 `tests/main.py`（下方文件树中的 `main.py`），在 `tests/` 目录下运行 `python main.py` 启动（端口 8000），或运行 `pytest` 执行测试。

右侧内置了在线调试面板：始终使用内置 OpenAPI 快照与模拟响应，无需启动后端即可填写参数并看到模拟的请求与响应；用户数据与查询结果在模拟会话内保持一致，点击面板上的「重置」可恢复全部初始数据。启动服务后，可访问各子应用的 Swagger 文档：`http://127.0.0.1:8000/app1/docs`、`http://127.0.0.1:8000/app2/docs`。

想了解业务项目如何按模块分层组织，见 [项目组织方式](/examples/project-structure)。

<ExampleBrowser lang="zh" />
```

#### `website/docs/zh/examples/project-structure.mdx`

- 状态：新增，改动 +23 / -0

```mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

以一个简化的点餐系统为例，展示如何用 FastAPI Boot 按模块和分层组织一个稍大的项目。项目按业务拆分为用户、菜品、订单三个模块，每个模块根据复杂度按需包含 `controller.py`、`service.py`、`dao.py`、`schema.py`；数据库模型被多个 Service 共用，统一放在 `shared/models/` 目录（按业务域拆分文件）；可复用的请求依赖放在 `shared/hooks/` 目录。下方代码区可以查看完整目录与源码。

- **用户模块**：维护用户信息，提供查询用户列表、查询详情和创建用户接口
- **菜品模块**：维护菜品价格与库存，提供菜品查询、新增菜品和库存扣减
- **订单模块**：查询接口公开；下单、取消等写操作通过 `use_dep(use_current_user_id)` 从 `Authorization: Bearer <用户ID>` 请求头解析用户 ID（缺失或非法返回 401），并按 `@Prefix()` 层隔离。下单时校验用户与菜品是否存在、库存是否充足，成功后创建订单并扣减库存；取消订单时校验状态并回补库存。订单层还通过 `use_http_middleware` 记录请求日志与耗时（响应头回写 `X-Request-Duration-Ms`）

各层职责：

| 文件            | 职责                                                     |
| --------------- | -------------------------------------------------------- |
| `controller.py` | 接收请求、参数校验、返回 `BaseResp`，不写业务逻辑        |
| `service.py`    | 业务编排（下单、校验库存等），可注入多个 DAO             |
| `dao.py`        | 数据访问，使用 Tortoise 原生 SQL 或 QuerySet             |
| `model.py`      | 模块内表模型；跨模块共享的模型放 `shared/models/`         |
| `schema.py`     | Pydantic 请求/响应模型                                   |

入口 `app.py` 负责创建应用并注册各模块 Controller，`shared/lifespan.py` 初始化数据库并写入示例用户与菜品数据；`config.py` 集中管理数据库配置；`shared/models/` 按域集中定义 Tortoise 模型；`shared/hooks/use_pagination.py` 提供公共分页 hook（`page` / `page_size` → `offset` / `limit`），由于只有列表接口使用，按最佳实践直接写在函数签名的 `Depends(...)` 中；`use_auth.py` 从 `Authorization: Bearer <用户ID>` 头解析当前用户 ID（演示中 Bearer 后直接填用户 ID，生产环境应替换为 JWT 等带签名的 token），被下单、取消两个写接口共用，因此通过嵌套 `@Prefix()` 层的 `use_dep` 统一声明；解析出的用户 ID 用于归属校验（只能为自己下单、取消自己的订单，越权返回 403）；`shared/middlewares/request_log.py` 提供按层生效的请求日志中间件。

调试面板使用内置 OpenAPI 快照与模拟响应，可体验查询用户/菜品、创建订单、扣减库存和缺货提示等流程，点击「重置」可恢复初始数据。若要在本地启动真实服务，可在 `tests/` 目录下执行 `python src/order_system/main.py` 或 `uvicorn src.order_system.app:app --port 8001`（下方文件树中的 `main.py` 为点餐系统的启动入口）。

<ExampleBrowser lang="zh" project="order" />
```

#### `website/docs/zh/guide/common-dependency.md`

- 状态：修改，改动 +30 / -84

````markdown
# 公共依赖

同一 Controller 的多个接口常需要同一份依赖（鉴权、分页参数、UA、租户等）。`use_dep` 把它提到类属性：**声明一次，本层所有接口可用**，值在**请求时**解析并通过 `self.<属性名>` 读取。

它在语义上等价于给本层每个接口都加了一个 FastAPI `Depends`，但函数签名保持干净。

## 基本用法

```python
from fastapi import Request
from fastapi_boot.core import Controller, Get, provide_app, use_dep


def get_ua(request: Request) -> str:
    return request.headers.get('user-agent', '')


@Controller('/foo')
class FooController:
    ua: str = use_dep(get_ua)

    @Get('/ua')
    def read_ua(self):
        return self.ua


app = provide_app(controllers=[FooController])
```

要点：

- 属性名就是读取时的 `self.ua`，可声明多个，也可加类型注解。
- 依赖函数抛出的异常（如 `HTTPException`）会让请求直接失败，行为与原生 `Depends` 一致。
- HTTP 与 WebSocket 路由都适用。

完整签名与参数（`use_cache`、`scope`、`max_concurrency` 等）见 [use_dep API](/api/di/use-dep)。

## 用 @Prefix 按层隔离

`@Prefix` 除了加路径前缀，还能**按层隔离**：`use_dep` 只作用于声明所在的那一层，内外层互不影响。

典型需求是「同一前缀下，部分接口需要鉴权、部分公开」。依赖声明在块内时，块内校验、块外不校验：

```python
from fastapi import HTTPException, Query
from fastapi_boot.core import Controller, Get, Post, Prefix, Put, use_dep


def get_p(p: str = Query()) -> str:
    if len(p) < 5:
        raise HTTPException(400, 'p 至少 5 个字符')
    return p


@Controller('/foo')
class FooController:
    @Get('/bar1')
    def fn1(self):
        # 块外：拿不到 p，也不受校验影响
        return ''

    @Prefix('/bar23')
    class Bar23:
        p: str = use_dep(get_p)

        @Post('/bar2')
        def fn2(self):
            return self.p

        @Put('/bar3')
        def fn3(self):
            return self.p
```

反过来，依赖声明在外层、只想圈出少数公开接口时，用一个无额外前缀的 `@Prefix()`：

```python
@Controller('/foo')
class FooController:
    p: str = use_dep(get_p)

    @Post('/bar2')
    def fn2(self):
        return self.p

    @Prefix()
    class Public:
        @Get('/bar1')
        def fn1(self):
            return ''
```

> 隔离只看**声明所在的类/块**，与路径字符串无关。两个块即使拼出相同 URL，配置也各自独立；但重复的 `url + method` 会导致路由叠加。

## 常见模式

### 鉴权与当前用户

```python
from fastapi import Header, HTTPException

def current_user(authorization: str | None = Header(default=None)):
    if not authorization:
        raise HTTPException(status_code=401, detail='Unauthorized')
    return verify_token(authorization)


@Controller('/orders')
class OrderController:
    user = use_dep(current_user)

    @Get('/mine')
    def mine(self):
        return {'uid': self.user.id}
```

### 分页参数

把分页换算封装成依赖函数，用 `use_dep` 挂到类属性，接口里通过 `self.page_info` 读取：

```python
from fastapi import Query
from fastapi_boot.core import Controller, Get, use_dep


def pagination(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
    return {'offset': (page - 1) * size, 'limit': size}


@Controller('/books')
class BookController:
    page_info = use_dep(pagination)

    @Get('/')
    async def list_books(self):
        return self.page_info
```

`GET /books/` 返回 `{'offset': 0, 'limit': 20}`；`GET /books/?page=2&size=10` 返回 `{'offset': 10, 'limit': 10}`。`page < 1` 或 `size` 超出 1~100 时由 FastAPI 自动返回 422。

### 多个依赖组合

依赖函数之间可以互相依赖，FastAPI 会自动构建依赖树；`use_dep` 只是把这棵树挂到类属性上。

## 与原生 Depends 的关系

`use_dep` 只是原生 `Depends` 的语法糖，底层复用 FastAPI 的依赖解析，行为完全一致；仅声明位置（类属性）与读取方式（`self.xxx`）不同，详见 [use_dep API](/api/di/use-dep)。

## use_dep 与类属性注入（DI）怎么选

两者都通过 `self.xxx` 读取，但时机和生命周期完全不同：

| 维度                | `use_dep`                              | `@Injectable` / 类属性注入             |
| ------------------- | -------------------------------------- | -------------------------------------- |
| 解析时机            | 每个**请求**（FastAPI 依赖解析）       | 导入时**一次**（容器单例）             |
| 能否访问请求上下文  | 能（`Request`/`Header`/`Query`/`Path`）| 不能（没有请求）                       |
| 生命周期            | 按 `scope`/缓存策略，可 `yield` 清理   | 进程级单例                             |
| 适合内容            | 鉴权用户、分页、UA、请求级 DB Session  | Service、Repository、配置、连接池      |
| 失败时机            | 请求进入接口前                         | 导入期立即报错                         |
| 与 FastAPI 生态     | 完全一致（OpenAPI、依赖覆盖）          | 框架自有容器，与 FastAPI 依赖独立      |

## 最佳实践

1. **只在同一层多个接口复用时才提取 `use_dep`**；单个接口专用的依赖直接写在函数签名里，与原生 `Depends` 一样。
2. **依赖函数只负责解析、校验和取资源**，不写业务逻辑；业务逻辑放到 `@Injectable` 的 Service。
3. **请求级资源用 `yield` 依赖管理**（数据库连接、事务），并按生命周期选择合适的 `scope`，确保资源被归还。
4. **鉴权等横切逻辑集中声明在最外层 Controller**，公开接口用无额外前缀的空 `@Prefix()` 圈出，避免逐个接口遗漏。
5. **不要修改 `@Controller` 装饰类上的变量**：该类的实例在请求间共享，`self.xxx = ...` 会被并发请求覆盖。endpoint 只调用注入的依赖。

## 下一步

- [中间件](/guide/middleware)：与 `use_dep` 相同的按层隔离规则
- [路由与视图](/guide/routing)：`@Prefix` 的路径拼接规则与边界
- [依赖注入](/guide/dependency-injection)：请求外的单例组件管理
- [所有 API](/api/di/use-dep)：`use_dep` 参数说明
````

#### `website/docs/zh/guide/dependency-injection.md`

- 状态：修改，改动 +15 / -47

````markdown
# 依赖注入

框架自带一个**进程级单例容器**，负责管理 Service、Repository、配置等业务组件。Bean 在模块导入时创建并注册，之后所有注入点共享同一个实例。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## 它解决什么问题

原生 FastAPI 的 `Depends` 适合“每个请求解析一次、可访问请求上下文”的依赖；而业务组件（数据库 Repository、外部客户端、配置）通常希望：

- 全局单例，避免重复初始化连接；
- 构造时自动装配依赖，不用手写嵌套 `new`；
- 与 Controller 的 `self.xxx` 读取方式统一。

真正的容器是框架维护的进程级单例（内部是 `{类型: 实例}` 的注册表）；`@Injectable` / `@Bean` 只是在导入时创建实例并注册进容器的入口，容器本身由框架持有。它与 FastAPI 的 `Depends` 并行存在、各司其职（对比见[公共依赖](/guide/common-dependency#use_dep-与类属性注入di怎么选)）。

## 注册 Bean

### @Injectable

装饰一个类，把它的**实例**注册进容器：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserService: ...


@Injectable('user_service_v2')   # 类型 + 名字
class V2UserService: ...
```

- 不传名字时按**类型**注册；传名字时按 **类型 + 名字** 注册（用于同一接口的多个实现）。
- 同一类型（或“类型 + 名字”）重复注册会告警并**替换**旧实例。

完整签名与行为见 [Injectable API](/api/di/injectable)。

### @Bean

装饰一个工厂函数，把**返回值**注册进容器。返回值必须有类型注解：

```python
from fastapi_boot.core import Bean


class User:
    def __init__(self):
        self.name = 'foo'


@Bean
def create_user() -> User:
    return User()


@Bean('admin')
def create_admin() -> User:
    return User()
```

`@Bean` 适合第三方类、需要复杂初始化的对象、接口的多实现。工厂函数的参数同样由容器注入，详见 [Bean API](/api/di/bean)。

## 注入依赖

### 类属性注入

类的属性**只写注解、不写赋值**即参与注入，无需手写 `__init__`。对应类型未注册时，导入期就会报错：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Controller, Get, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo:
    def all(self):
        return []


@Injectable
class UserService:
    repo: UserRepo                    # 按类型注入
    admin: Annotated[User, 'admin']   # 按类型 + 名字注入


@Controller('/user')
class UserController:
    service: UserService

    @Get('/admin')
    async def admin_name(self):
        return {'name': self.service.admin.name, 'users': self.service.repo.all()}
```

`@Controller` 类、`@Prefix` 内嵌类、`@Injectable` 类都支持；完整规则与边界见 [Injectable API](/api/di/injectable#注意)。

### `__init__` 参数注入

无默认值的构造参数按类型（或 `Annotated` 的类型 + 名字）注入；有默认值的参数直接使用默认值：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class User:
    def __init__(self, name: str):
        self.name = name


@Bean('admin')
def create_admin() -> User:
    return User('admin')


@Injectable
class UserRepo: ...


@Injectable
class UserService:
    def __init__(self, repo: UserRepo, admin: Annotated[User, 'admin']):
        self.repo = repo
        self.admin = admin
```

### Bean 工厂的参数注入

`@Bean` 函数的参数同样由容器解析：

```python
from typing import Annotated
from fastapi_boot.core import Bean, Injectable


class Book:
    def __init__(self, name: str):
        self.name = name


@Bean('三国演义')
def sanguo() -> Book:
    return Book('三国演义')


@Bean('合集')
def all_books(b1: Annotated[Book, '三国演义']) -> list[Book]:
    return [b1]


@Injectable
class Library:
    books: Annotated[list[Book], '合集']
```

### 直接获取：inject

不经过装饰器，随时向容器要实例：

```python
from fastapi_boot.core import inject

service = inject(UserService)
admin = inject(User, 'admin')
```

类型或名字未注册时抛 `InjectFailException`，也可在普通函数、脚本、测试中使用，详见 [inject API](/api/di/inject)。

需要按请求解析或依赖 `Request`/`Header` 的值时使用 [`use_dep`](/guide/common-dependency)；与 DI 的选型对比见[公共依赖](/guide/common-dependency#use_dep-与类属性注入di怎么选)。两者可以组合，请求级依赖函数内部可用 `inject(Service)` 取单例。

## 最佳实践

1. **面向接口注册、按名字区分多实现**，方便在测试与生产间切换。
2. **复杂初始化放进 `@Bean` 工厂函数**，第三方客户端、配置读取都适合。
3. **优先显式构造函数注入**，IDE 跳转与类型检查更友好；类属性注入适合快速组装 Controller。
4. **在应用入口集中导入业务模块**，或统一通过 `controllers` 列表驱动导入。
5. **不要把请求状态放进单例**（用户、租户、事务）：单例在所有请求间共享；请求级数据用 `use_dep` 或显式参数传递。
6. **DAO 用 `@Injectable` + Tortoise 装饰器方法**，见 [Tortoise 工具](/guide/tortoise#与依赖注入配合)。

## 下一步

- [公共依赖](/guide/common-dependency)：请求级依赖与 `self.xxx` 读取
- [子应用](/guide/subapp)：进程级容器如何在多个子应用间共享
- [Injectable API](/api/di/injectable) / [Bean API](/api/di/bean) / [inject API](/api/di/inject)：参数、行为与边界
- [所有 API](/api/#依赖注入)：`Injectable`、`Bean`、`inject` 的参数与行为
````

#### `website/docs/zh/guide/index.md`

- 状态：修改，改动 +28 / -68

````markdown
# 快速开始

FastAPI Boot 是一个**声明式的 FastAPI 装配层**：用装饰器描述路由、依赖、中间件与 MCP 工具，最后由 `provide_app` 统一挂载。它不替换 FastAPI——返回的仍是标准 `FastAPI` 实例，原生能力（`mount`、`add_middleware`、异常处理器、lifespan、OpenAPI）全部可用。

## 环境要求

- Python `>= 3.11`
- FastAPI `>=0.169`（开发与文档基于 **0.169.1** 实测）、Pydantic `>=2.14`
- 安装包会自动带入 `fastapi`、`pydantic`、`uvicorn`

## 安装

```bash
pip install fastapi-boot
# 或者
uv add fastapi-boot
```

按需安装可选能力：

| Extra                | 内容                              |
| -------------------- | --------------------------------- |
| `[mcp]`              | `fastmcp>=4.2.11`，MCP 工具注册   |
| `[db]`               | Tortoise ORM + SQLite 驱动        |
| `[db-mysql]`         | Tortoise ORM + MySQL 驱动          |
| `[db-postgresql]`    | Tortoise ORM + PostgreSQL 驱动    |
| `[db-all]`           | 以上全部数据库驱动                 |

```bash
pip install "fastapi-boot[mcp]"
pip install "fastapi-boot[db]"
```

## 最小示例

新建 `main.py`：

```python
import uvicorn
from typing import Annotated
from fastapi import Query
from fastapi_boot.core import Controller, Get, Post, provide_app


# FBV：函数视图，直接挂在应用上
@Get('/r1')
def top_level_fbv1():
    return '/r1'


# FBV：挂在 Controller 上，共享它的前缀
@Controller('/r2').get('')
def top_level_fbv2():
    return '/r2'


# CBV：类视图（推荐）
@Controller('/r3')
class CBVController:
    @Get('/1')
    async def cbv_endpoint1(self):
        return '/r3/1'

    @Post('/2')
    def cbv_endpoint2(self, q: Annotated[str, Query()]):
        return dict(query=q, path='/r3/2')


# 所有视图都要在这里注册，否则不会被挂载
app = provide_app(controllers=[top_level_fbv1, top_level_fbv2, CBVController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

最终接口：`GET /r1`、`GET /r2`、`GET /r3/1`、`POST /r3/2`。

启动后访问 `http://127.0.0.1:8000/docs` 查看自动生成的接口文档。

## 核心心智模型：先收集，后挂载

看过示例，再看它背后的机制。记住一条主线即可：**装饰器只记录声明，`provide_app` 才真正生效**。

```text
写代码（import 模块）                启动应用（provide_app）
──────────────────────              ──────────────────────
@Get / @Controller                 统一挂载：路由、依赖、
@use_dep / 中间件 / @MCPTool   中间件、MCP 工具
        │                                    │
        └──────── 记录（不碰 FastAPI）──────► 标准 FastAPI 实例
```

所以：

1. 装饰器不会立刻注册路由，只是把配置记录下来；
2. 调用 `provide_app(controllers=[...])` 时才统一挂载；
3. **用到的视图必须放进 `controllers` 列表**，否则不会生效。

这种设计让 Controller 可以分散在任意模块里，最后统一装配，类似 Spring/NestJS 的思路。

### 一个请求经过了什么

```text
HTTP 请求
  → 路由匹配
  → 全局 / 层中间件（洋葱模型）
  → FastAPI 依赖解析（use_dep 在此执行）
  → Controller 方法
  → 响应序列化（完全走 FastAPI）
```

`provide_app` 的 `app`、`controllers`、`mcp` 可选参数、实现原理与边界见 [provide_app](/api/application/provide-app)。

## 通过 CLI 初始化

```bash
fastapi-boot --name=Demo --host=127.0.0.1 --port=8000 --reload
```

| 参数       | 默认值      | 说明                                       |
| ---------- | ----------- | ------------------------------------------ |
| `--name`   | `demo`      | Controller 名称，决定生成的文件路径         |
| `--host`   | `127.0.0.1` | 监听地址                                   |
| `--port`   | `8000`      | 监听端口                                   |
| `--reload` | 关闭        | 是否开启热重载                             |

生成结构：

```text
.
├── main.py
└── src
    └── controller
        └── Demo.py
```

在项目根目录执行 `python main.py` 即可运行。当前目录已存在 `main.py` 或同名 Controller 文件时，命令会直接报错退出。

## 下一步

- [路由与视图](/guide/routing)：三种声明方式与视图选型、参数透传、`@Prefix` 分组与嵌套、WebSocket、路径边界
- [依赖注入](/guide/dependency-injection)：`@Injectable`、`@Bean`、`inject` 与类属性注入
- [公共依赖](/guide/common-dependency)：`use_dep` 与按层隔离
- [中间件](/guide/middleware)：HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [MCP 工具](/guide/mcp)：按需把 Controller 接口暴露为 MCP 工具
- [Tortoise 工具](/guide/tortoise)：声明式原生 SQL
- [所有 API](/api/)：完整导出与参数速查
````

#### `website/docs/zh/guide/mcp.md`

- 状态：修改，改动 +46 / -203

````markdown
# MCP 工具

`@MCPTool()` 把指定的 HTTP 接口同时注册为 [MCP](https://modelcontextprotocol.io/) 工具，底层是 FastAPI 官方集成的 FastMCP（与 `app.mcp()` 同源），无需复制函数；未加装饰器的接口仍是普通 HTTP 路由。

> 基于 FastAPI `0.169.1` + `fastmcp>=4.2.11` 实测。

## 安装

```bash
pip install "fastapi-boot[mcp]"
```

未安装 `fastmcp` 时导入 `MCPTool` 会失败。

## 基本用法

在 `@Controller` 方法上，把 `@MCPTool()` 叠在 HTTP 装饰器**外层**：

```python
from fastapi_boot.core import Controller, Get, MCPTool, Post, provide_app


@Controller('/book')
class BookController:
    @Post()
    async def add_book(self, book: BookDTO):
        ...

    @Get('/cnt')
    async def get_book_cnt(self):
        ...

    @MCPTool()
    @Get('/all')
    async def get_all_books(self):
        ...


app = provide_app(controllers=[BookController])
```

只有被装饰的方法会注册为工具。**装饰顺序不能反**：`@MCPTool()` 必须在 `@Get()` / `@Post()` 之上，颠倒会触发 `invalid MCP decorator usage` 警告且不注册。

工具名默认取方法名（**不含** Controller 路径前缀），方法 docstring 会成为工具描述。

### `mcp` 参数：什么时候显式传

`provide_app` 的 `mcp` 默认为 `None`：

- **不传（最常见）**：无需配置。第一个 `@MCPTool()` 注册时才惰性调用 `app.mcp()`，默认挂载 `/mcp` 端点，同一 app 的工具共享一个实例；没有任何工具时不会创建。
- **显式传入**：需要自定义端点路径（`app.mcp('/assistant')`）、鉴权（`app.mcp(auth=...)`），或与原生 `@mcp.tool`、resources、prompts 共用实例时。传入后框架直接使用，不再自动创建：

```python
from fastapi import FastAPI
from fastapi_boot.core import MCPTool, provide_app

app = FastAPI()
mcp = app.mcp()


@mcp.tool
def get_user(user_id: str) -> dict:
    ...


provide_app(app=app, controllers=[BookController], mcp=mcp)
```

## 自定义工具名与参数

第一个位置参数是工具名，其余参数与 FastMCP `tool()` 一致，完整列表见 [MCPTool API](/api/mcp/mcp-tool)：

```python
@MCPTool('获取所有图书', description='返回全部图书列表', tags={'book'})
@Get('/all')
async def get_all_books(self):
    ...
```

`description` 缺省时回退到 docstring。MCPTool 是装饰器工厂，第一个参数只接受名字字符串——没有原生 `tool(name_or_fn)` 的函数分支。

## 顶层函数：链式装饰与裸路由

```python
@MCPTool()
@Controller('/mcp1').get('/get')
def get_book(name: str):
    return {'name': name}


@MCPTool()
@Get('/bare')
def bare_top(q: str):
    return {'q': q}
```

- 工具名取**函数名**，HTTP 路径为 Controller 前缀与装饰路径拼接；`.post()` / `.put()` / `.delete()` / `.api_route()` 同理。
- **顶层函数必须显式加入 `provide_app(controllers=[...])`**，启动时才会执行挂载与注册；类方法随 Controller 自动收集。

## 最终路径与端点（实测）

不同声明形态的 HTTP 路径、MCP 端点与工具名对照表见 [MCPTool API：三种声明形态与最终路径](/api/mcp/mcp-tool#三种声明形态与最终路径)。

## use_dep 依赖在 MCP 侧的行为

MCP 调用不经过 FastAPI 依赖解析：无参依赖会在 FastAPI 与 FastMCP 两侧双挂，带参依赖不双挂、退化为普通工具入参。完整说明、示例与对照表见 [MCPTool API：use_dep 依赖在 MCP 侧的行为](/api/mcp/mcp-tool#use_dep-依赖在-mcp-侧的行为)；`use_dep` 的声明与隔离规则见 [use_dep API](/api/di/use-dep)。

## 错误遮蔽

FastMCP 默认遮蔽工具异常详情，客户端通常只看到 `Error calling tool '<name>'`，完整堆栈在服务端日志。需要把业务错误返回给客户端时，在工具函数内捕获并返回结构化结果；详见 [MCPTool API：错误遮蔽](/api/mcp/mcp-tool#错误遮蔽)。

## 限制与安全

- **入参只放客户端可提供的标量或 Pydantic 模型**：`Request`、请求头、cookie、`UploadFile` 等 HTTP 专属上下文在 MCP 调用中不存在。
- **默认任何能访问端点的人都能调用全部工具**，且全局 `dependencies` 不生效。公网暴露时用 `app.mcp(auth=...)` 做鉴权，不要依赖 `use_dep` 中的 HTTP 鉴权；有副作用的工具（增删改、支付、发消息）与只读工具分层；公网域名部署时设置 `FASTAPI_PUBLIC_URL`。
- WebSocket 路由不注册为工具、装饰顺序与非法位置等行为边界见 [MCPTool API：情况与边界](/api/mcp/mcp-tool#情况与边界)。

## 调试与验证

```bash
fastmcp list http://127.0.0.1:8000/mcp
fastmcp call http://127.0.0.1:8000/mcp get_all_books
```

排查顺序：

1. `/docs` 确认 HTTP 路由与参数正常；
2. `fastmcp list` 确认工具名与 Schema；
3. 服务端日志查看工具内部异常（客户端详情被遮蔽）。

## 下一步

- [公共依赖](/guide/common-dependency)：`use_dep` 的声明、隔离与双挂规则
- [子应用](/guide/subapp)：`mount` 组装多个应用时的 MCP 端点路径
- [MCPTool API](/api/mcp/mcp-tool)：完整参数表、实现原理与行为边界
- [依赖注入](/guide/dependency-injection)：在工具方法中使用 Service 单例
````

#### `website/docs/zh/guide/middleware.md`

- 状态：修改，改动 +6 / -32

````markdown
# 中间件

在 `Controller` 或 `@Prefix` 块上声明中间件，只对**本层直接定义**的路由生效。支持 HTTP 与 WebSocket，函数签名与 FastAPI 原生中间件一致。

> 本章示例省略 `provide_app` 组装，所有 Controller 都需在其中注册，见[快速开始](/guide/#最小示例)。

## HTTP 中间件

必须是异步函数：

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, use_http_middleware


async def log_middleware(request: Request, call_next: Callable):
    print('请求前:', request.url.path)
    response = await call_next(request)
    print('请求后:', response.status_code)
    return response


@Controller('/middleware')
class MiddlewareController:
    _ = use_http_middleware(log_middleware)  # 返回值只是占位符，属性名任意

    @Get()
    def ping(self):
        return 'ok'
```

### 执行顺序：洋葱模型

传入多个中间件时，**后传入的在外层**；每个中间件在 `await call_next(request)` 之前执行请求前逻辑，之后执行响应后逻辑。完整图示与说明见 [use_http_middleware API](/api/middleware/http#执行顺序洋葱模型)。

### 与原生中间件的区别

`use_http_middleware` 只拦截本层声明过的接口，而原生 `app.add_middleware` 作用于整个 app（404 等未匹配请求也会经过）。对照表与全局中间件写法见 [use_http_middleware API](/api/middleware/http#与原生中间件的区别)。

## WebSocket 中间件

签名是 `(websocket, call_next)`，通过 `only_message` 控制拦截哪些事件：

```python
from collections.abc import Callable, Coroutine
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS, use_ws_middleware


async def auth_middleware(
    websocket: WebSocket, call_next: Callable[[WebSocket], Coroutine]
):
    print('消息发送前校验')
    await call_next(websocket)
    print('消息发送后')


@Controller('/chat')
class ChatController:
    _ = use_ws_middleware(auth_middleware, only_message=True)

    @WS()
    async def echo(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

| `only_message`     | 进入中间件的事件                                                |
| ------------------ | --------------------------------------------------------------- |
| `False`（默认）    | 连接（`accept`）、发送消息、断开（`close`）等全部事件           |
| `True`             | 只有**发送消息**时进入；`accept`、`close` 直接放行              |

> WS 中间件只包裹**发送方向**（服务端发出的帧），不拦截 `receive_*` 入站消息；入站校验请在 endpoint 循环内自行处理。完整行为与限制见 [use_ws_middleware API](/api/middleware/ws#注意)。

## 作用范围：按层隔离

中间件只作用于**声明所在类直接定义**的接口，与 `use_dep` 一样按层隔离：

```python
from collections.abc import Callable
from fastapi import Request
from fastapi_boot.core import Controller, Get, Prefix, use_http_middleware


async def check_token(request: Request, call_next: Callable):
    return await call_next(request)


async def check_role(request: Request, call_next: Callable):
    return await call_next(request)


@Controller('/admin')
class AdminController:
    _ = use_http_middleware(check_token)   # 只拦本层直接定义的接口

    @Get('/public')
    def public(self):
        return 'ok'

    @Prefix('/secure')
    class Secure:
        _ = use_http_middleware(check_role)  # 只拦本块内的接口

        @Get('/data')
        def data(self):
            return 'secret'
```

`/admin/public` 只经过 `check_token`，`/admin/secure/data` 只经过 `check_role`。每层建议只声明一次，多个函数一次传入。

## 匹配规则

层 HTTP 中间件按**最终路径 + 请求方法**精确匹配，且不区分路由属于哪个 Controller；带路径参数的路由当前不生效，重复的 `url + method` 会双重生效。完整规则与规避方式见 [use_http_middleware API](/api/middleware/http#匹配规则)；WebSocket 中间件按连接生效，参数化 WS 路由正常，见 [use_ws_middleware API](/api/middleware/ws#注意)。

## 最佳实践

1. **全局关注点用原生 `app.add_middleware`**（CORS、压缩、请求 ID）；只有按业务域/层隔离的逻辑才用 `use_http_middleware`。
2. 每层只声明一次，多个函数一次传入，注意洋葱顺序（后传在外）。
3. 鉴权优先用 `use_dep` 或原生 `dependencies`（有依赖注入与 OpenAPI 标注）；只有需要改写请求/响应（日志、追踪、统一响应包装）时才用中间件。
4. WebSocket 连接鉴权通常放在 `accept()` 之前或用 `dependencies`；消息处理用 `only_message=True`。
5. 保证路径唯一，避免重复 `url + method` 导致中间件双重执行。

## 下一步

- [公共依赖](/guide/common-dependency)：相同的按层隔离规则
- [子应用](/guide/subapp)：多应用挂载与路径匹配
- [中间件 API](/api/middleware/http)：`use_http_middleware` 参数、匹配规则与实现原理
- [WebSocket 中间件 API](/api/middleware/ws)：`use_ws_middleware` 参数与行为边界
- [所有 API](/api/#中间件)：`use_http_middleware`、`use_ws_middleware` 参数
````

#### `website/docs/zh/guide/routing.md`

- 状态：修改，改动 +44 / -125

````markdown
# 路由与视图

路由通过装饰器声明：`@Get`、`Controller().get()` 等路由装饰器的参数与 FastAPI 的 `app.get` 一致；`Controller(...)` 的初始化参数与 `APIRouter(...)` 一致（另扩展了请求体限制参数）。**三种写法最终都要把函数或类传给 `provide_app(controllers=[...])` 才能挂载到 app**：裸 `@Get` 与类视图由 `provide_app` 直接挂载；链式写法在装饰时先挂到 Controller 实例，再由 `provide_app` 把它包含进 app。

## 可用装饰器

| 装饰器                                                       | 对应 FastAPI 能力               |
| ------------------------------------------------------------ | ------------------------------- |
| `Get` `Post` `Put` `Delete` `Head` `Patch` `Trace` `Options` | 对应 HTTP 方法                  |
| `Req` / `Controller().api_route()`                           | 通用路由，用 `methods=[...]` 指定方法 |
| `WS`（`WebSocket` 的别名）/ `Controller().websocket()`       | WebSocket 路由                  |

完整参数见[所有 API](/api/routing/common-parameters)。

### 方式一：模块顶层函数（FBV）

直接装饰**模块顶层**函数，路径不带 Controller 前缀。

```python
from fastapi_boot.core import Get, provide_app


@Get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

### 方式二：挂在 Controller 实例上（链式 FBV）

单个函数接口，通过 Controller 挂载，可携带前缀。

```python
from fastapi_boot.core import Controller, provide_app


@Controller('/api').get('/ping')
def ping():
    return 'pong'


app = provide_app(controllers=[ping])
```

最终路径是 `/api/ping`。`.get` / `.post` / `.put` / `.delete` / `.head` / `.patch` / `.trace` / `.options` 与同名装饰器等价；`.api_route(...)`、`.websocket(...)` 也可用。

### 方式三：类视图（CBV，推荐）

前缀写在 `@Controller` 上，方法上的装饰器只关心自己的路径：

```python
from pydantic import BaseModel
from fastapi_boot.core import Controller, Get, Post, provide_app


class UserDTO(BaseModel):
    name: str


@Controller('/user')
class UserController:
    @Get('/all')
    async def get_all(self):
        return []

    @Post()
    async def create(self, dto: UserDTO):
        return dto


app = provide_app(controllers=[UserController])
```

- 只有类视图的方法有 `self`，框架自动传入实例；方式一、方式二是普通函数，没有 `self`，无法使用声明在类属性上的 `use_dep` 公共依赖、`use_http_middleware` 按层中间件等能力（函数参数里的原生 `Depends`、app 级中间件不受影响）。类视图方法不写 `self` 也能工作，但拿不到实例状态。
- 路径为 `''`（如 `@Post()`）表示直接使用当前层前缀，即 `POST /user`。
- 方法装饰器只有在类被 `@Controller`（或 `@Prefix` 块）装饰时才会生效。

## 三种视图怎么选

| 是什么 | 使用场景 |
| --- | --- |
| `@Get('/ping')` 装饰模块级函数 | 单个接口，无 Controller 前缀 |
| `@Controller('/api').get('/ping')` | 单个接口，经 Controller 挂载，可带前缀等路由参数 |
| `@Controller('/user')` 装饰类 | 多接口聚合，**推荐默认写法** |

选型建议：

- **一个业务模块一个 `@Controller` 类**，前缀写在类上，方法只关心自己的路径；
- 前两种都是单个接口，区别只在挂载载体：`@Get` 不经 Controller，链式写法可带 Controller 前缀和组级参数；
- 三种写法可混用。

## 通用路由：Req 与 api_route

让一个路径同时响应多个方法时，用 `Req`（或 `api_route`）指定 `methods`：

```python
from fastapi_boot.core import Controller, Req

@Controller('/item')
class ItemController:
    @Req('/{item_id}', methods=['GET', 'DELETE'])
    def handle(self, item_id: int):
        return {'id': item_id, 'method': 'get or delete'}
```

`methods` 未指定时默认 `['GET']`。

## 路由参数

`response_model`、`status_code`、`tags`、`dependencies`、`summary`、`responses`、`deprecated`、`openapi_extra` 等参数直接透传给 FastAPI，写法与原生一致（如 `@Get('/all', response_model=list[str], summary='查询全部用户')`）。完整参数、请求体限制参数（`strict_content_type` / `max_body_size` / `form_limits`，FastAPI 0.169 新增）及其继承与覆盖规则见[路由装饰器通用参数](/api/routing/common-parameters)。

## Prefix：路由分组与隔离

`@Prefix` 在 Controller 内部划分路由块，可以任意层嵌套，前缀按层级拼接：

```python
from fastapi_boot.core import Controller, Get, Prefix

@Controller('/admin')
class AdminController:
    @Prefix('/v1')
    class V1:
        @Get('/ping')
        def ping(self):
            return 'pong'
```

最终路径是 `/admin/v1/ping`。

`@Prefix` 有两个作用：

1. **加公共前缀**，任意层嵌套；
2. **按层隔离配置**：`use_dep`、中间件、类属性注入只作用于声明所在的那一层，内外层互不影响。每层是独立的类，内层拿不到外层 Controller 的属性，需要时在内层重新声明。

无参 `@Prefix()` 只隔离配置、不增加路径。完整示例（含 `use_dep` 与类属性注入）与路径拼接规则矩阵见 [Prefix](/api/controller/prefix#路径拼接规则与实测边界)。

## WebSocket

`WS` 是 `WebSocket` 路由装饰器的别名，参数只有 `path`、`name`、`dependencies`：

```python
from fastapi import WebSocket
from fastapi_boot.core import Controller, WS

@Controller('/chat')
class ChatController:
    @WS('/channel')
    async def channel(self, websocket: WebSocket):
        await websocket.accept()
        while True:
            data = await websocket.receive_json()
            await websocket.send_json(data)
```

也可以作为函数视图直接挂到应用上。完整参数与说明见 [WebSocket](/api/routing/websocket)；WebSocket 中间件见[中间件](/guide/middleware#websocket-中间件)；WebSocket 路由不会注册为 MCP 工具。

## 路由顺序与匹配

同一层内按类中方法的声明顺序注册与匹配，静态路径要写在动态路径前面；不同 Controller / `@Prefix` 块按 `provide_app(controllers=[...])` 的列表顺序注册，路径可能重叠时把更具体的放前面；避免在不同视图里重复声明相同的 `url + method`。完整规则与示例见[路由装饰器通用参数](/api/routing/common-parameters#路由顺序与匹配)。

## 组装

所有视图最后都要交给 `provide_app`：

```python
from fastapi_boot.core import provide_app

app = provide_app(controllers=[ping, UserController, ChatController])
```

返回标准 `FastAPI`，可继续调用 `add_middleware`、`mount`、`add_exception_handler`、`include_router` 等。

## 常见错误清单

| 现象 | 原因与处理 |
| ---- | ---------- |
| 路由 404，但代码看起来没问题 | 忘了把视图放进 `provide_app(controllers=...)` |
| 类内裸 `@Get` 不生效 | 类必须用 `@Controller` 装饰（或位于其 `@Prefix` 块内）并传给 `provide_app`；嵌套在其他函数内的函数不会被挂载 |
| 链式函数报 `self` 缺失（422） | `self` 只属于类视图；链式/裸函数不要声明 `self` |
| 嵌套类里的接口不生效 | 嵌套类必须用 `@Prefix` 装饰，且外层类被 `@Controller` 装饰 |
| 构造 Controller 报 `prefix must not end with '/'` | 去掉 `prefix` 结尾的 `/`；见[实测边界](/api/controller/prefix#路径拼接规则与实测边界) |
| 静态路径返回了动态参数值 | 注册顺序问题，把静态路由移到 `/{param}` 之前 |
| 类属性拿不到注入值 | 属性写了默认值/赋值（仅写注解才会注入），或依赖未注册 |

## 最佳实践

1. 一个业务模块一个 `@Controller`；需要按层声明依赖/中间件时用嵌套 `@Prefix`。
2. 优先类视图；需要暴露为 MCP 工具的接口在路由装饰器外叠加 `@MCPTool()`（见 [MCP 工具](/guide/mcp)）。
3. 静态路径声明在动态路径之前；避免重复的 `url + method`。
4. 路由级限制放在最贴近的 Controller 上统一配置，个别接口再覆盖。

## 下一步

- [依赖注入](/guide/dependency-injection)：把 Service 注入到 Controller
- [公共依赖](/guide/common-dependency)：用 `use_dep` 抽取本层重复依赖
- [中间件](/guide/middleware)：给路由加 HTTP / WebSocket 中间件
- [子应用](/guide/subapp)：按业务拆分并用 `mount` 组装
- [所有 API](/api/routing/common-parameters)：完整参数参考
````

#### `website/docs/zh/guide/subapp.md`

- 状态：删除（以下为删除前完整内容），改动 +0 / -136

````markdown
# 子应用

稍大的服务通常按业务拆成多个子应用，根应用只负责挂载。这里使用的就是 FastAPI 原生的 `mount`，因此根应用可以是普通 `FastAPI`，也可以是 `provide_app` 返回的实例。

## 目录结构

```text
.
├── main.py
└── modules
    ├── user1
    │   ├── app.py
    │   └── controller.py
    └── user2
        ├── app.py
        └── controller.py
```

## 根应用

```python
from fastapi import FastAPI
from modules.user1.app import app as app1
from modules.user2.app import app as app2

app = FastAPI()
app.mount('/user1', app1)
app.mount('/user2', app2)
```

也可以把根应用交给 `provide_app` 统一组装（根应用自身的 Controller 与子应用可以共存）：

```python
from fastapi_boot.core import provide_app
from modules.user1.app import app as app1

app = provide_app(controllers=[RootController])
app.mount('/user1', app1)
```

## 子应用

每个子应用仍然用 `provide_app` 组装自己的 Controller：

```python
# modules/user1/app.py
from fastapi_boot.core import provide_app
from modules.user1.controller import UserController

app = provide_app(controllers=[UserController])
```

```python
# modules/user1/controller.py
from fastapi_boot.core import Controller, Get


@Controller('/user')
class UserController:
    @Get()
    def fn(self):
        return 'user1'
```

子应用路由会带上挂载前缀，例如 `GET /user1/user`。

## 挂载后的路径与中间件匹配

- 子应用内 `@Controller('/user')` + `@Get()` 的完整外部路径是 `/user1/user`。
- 子应用上声明的[中间件](/guide/middleware)按**子应用内部路径**匹配，挂载前缀（此处 `/user1`）不影响匹配，静态路由实测 `/user1/user/all` 能正确命中。
- 已知限制：带路径参数的路由（`/user/{name}`）层中间件不会命中，详见[中间件匹配规则](/guide/middleware#匹配规则)。

## MCP 端点

每个通过 `app.mcp()` 创建过 MCP 的子应用都有自己的 FastMCP 实例与 `/mcp` 端点，挂载后：

| 子应用 | MCP 端点（外部访问） |
| ------ | -------------------- |
| `app.mount('/user1', app1)` | `/user1/mcp` |
| `app.mount('/user2', app2)` | `/user2/mcp` |

因此多个业务子应用可以各自暴露独立的 MCP 服务，工具集天然隔离；同一子应用内的多个 `@MCPTool()` 共享该子应用的同一个 FastMCP 实例。若希望统一在根应用暴露，可把工具集中在一个应用，或在根应用创建 `mcp` 实例并通过 `provide_app(mcp=mcp)` 注入（注意 `mount` 子应用的端点与根端点是分开的）。

## 依赖共享：进程级容器

DI 容器是**进程级单例**，与 app 实例无关。子应用里注册的 Bean 对整个进程可见，因此 `user1` 里 `@Injectable` 的服务可以直接注入到 `user2` 的 Controller：

```python
# modules/user1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'user1'
```

```python
# modules/user2/controller.py
from fastapi_boot.core import Controller, Get
from modules.user1.service import UserService


@Controller('/user')
class User2Controller:
    service: UserService

    @Get()
    def fn(self):
        return 'user2'
```

使用时通过 `self.service.greet()` 访问。前提是 `user1` 的模块已经被导入——**依赖顺序即导入顺序**，缺失依赖会在装饰时立即抛 `InjectFailException`。在根应用入口集中 import 各子应用模块（或通过导入子应用的 `app` 触发）即可保证顺序。

> 容器全局共享也意味着：不同子应用若注册了**同类型无名字**的 Bean，后注册者会替换前者并发出警告。多子应用并存时，建议用名字区分，或把同名类型约束在各自业务域内。

## 生命周期与数据库

- 每个子应用是独立的 `FastAPI` 实例，可拥有自己的 `lifespan`；`mount` 后由 Starlette 管理子应用生命周期。
- Tortoise 连接是进程级的，通常在根应用（或统一的启动钩子）中 `Tortoise.init` 一次即可，各子应用通过 `connection_name` 选择连接，见[Tortoise 工具](/guide/tortoise)。
- 需要在多个子应用间共享的请求级资源，用 `use_dep` 的 `yield` 依赖并显式设置 `scope`，不要存进全局单例。

## 最佳实践

1. 按业务域拆子应用，根应用只做 `mount` 与全局中间件/异常处理。
2. 在入口显式导入所有子应用模块，保证 Bean 注册顺序；不要依赖隐式副作用。
3. 跨子应用复用的 Service 放共享包，`@Injectable` 注册一次；同名实现用名字区分。
4. MCP 需要按业务隔离时，就让每个子应用拥有自己的 `/<prefix>/mcp`；需要统一入口时在根应用聚合。
5. 路径前缀保持"挂载前缀 + 单段 Controller 前缀"的清晰层次，避免多段 Controller 前缀的拼接问题（见[路由边界](/guide/routing#路径拼接规则与实测边界)）。

## 下一步

- [Tortoise 工具](/guide/tortoise)：在子应用中使用数据库工具
- [MCP 工具](/guide/mcp)：子应用的 MCP 端点与自定义实例
- [所有 API](/api/#provide_app)：`provide_app` 参数说明
````

#### `website/docs/zh/guide/subapp.mdx`

- 状态：新增，改动 +99 / -0

````mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

# 子应用

稍大的服务通常按业务拆成多个子应用，根应用只负责挂载。这里使用的就是 FastAPI 原生的 `mount`，因此根应用可以是普通 `FastAPI`，也可以是 `provide_app` 返回的实例。

## 最小示例

子应用的最小结构只有 5 个文件：根应用 `main.py`，以及两个子应用各自的 `main.py` 与 `controller.py`。

- `main.py`：根应用，创建 `FastAPI` 并 `app.mount('/app1', app1)`、`app.mount('/app2', app2)` 挂载两个子应用；末尾用 `if __name__ == '__main__': uvicorn.run('main:app', reload=True)` 启动，在根目录执行 `python main.py`（或 `uvicorn main:app`）即可运行。
- `app1/main.py`：用 `provide_app(controllers=[...])` 组装子应用 app1。
- `app1/controller.py`：`@Controller('/user')` + `@Get()`，挂载后外部路径为 `/app1/user`。
- `app2/main.py`：同样用 `provide_app(controllers=[...])` 组装子应用 app2。
- `app2/controller.py`：`@Controller('/order')` + `@Get()`，挂载后外部路径为 `/app2/order`。

下面的目录与代码区可以查看这 5 个文件的完整源码：

<ExampleBrowser lang="zh" project="subapp" hideDebug hideGithub />

根应用也可以交给 `provide_app` 统一组装（根应用自身的 Controller 与子应用可以共存）：

```python
from fastapi_boot.core import provide_app
from app1.main import app as app1

app = provide_app(controllers=[RootController])
app.mount('/app1', app1)
```

## 挂载后的路径与中间件匹配

- 子应用内 `@Controller('/user')` + `@Get()` 的完整外部路径是 `/app1/user`（`app2` 的 `@Controller('/order')` 为 `/app2/order`）。
- 子应用上声明的[中间件](/guide/middleware)按**子应用内部路径**匹配，挂载前缀（此处 `/app1`）不影响匹配，静态路由实测 `/app1/user` 能正确命中。
- 已知限制：带路径参数的路由（`/user/{name}`）层中间件不会命中，详见[中间件匹配规则](/guide/middleware#匹配规则)。

## MCP 端点

若子应用通过 `app.mcp()` 创建了 MCP，它拥有自己的 FastMCP 实例与 `/mcp` 端点，挂载后：

| 子应用 | MCP 端点（外部访问） |
| ------ | -------------------- |
| `app.mount('/app1', app1)` | `/app1/mcp` |
| `app.mount('/app2', app2)` | `/app2/mcp` |

因此多个业务子应用可以各自暴露独立的 MCP 服务，工具集天然隔离；同一子应用内的多个 `@MCPTool()` 共享该子应用的同一个 FastMCP 实例。若希望统一在根应用暴露，可把工具集中在一个应用，或按 [provide_app](/api/application/provide-app) 的 `mcp` 参数说明在根应用注入共享实例（注意 `mount` 子应用的端点与根端点是分开的）。工具注册与端点细节见 [MCP 工具](/guide/mcp)。

## 依赖共享：进程级容器

DI 容器是**进程级单例**，与 app 实例无关。子应用里注册的 Bean 对整个进程可见，因此 `app1` 里 `@Injectable` 的服务可以直接注入到 `app2` 的 Controller：

```python
# app1/service.py
from fastapi_boot.core import Injectable


@Injectable
class UserService:
    def greet(self):
        return 'app1'
```

```python
# app2/controller.py
from fastapi_boot.core import Controller, Get
from app1.service import UserService


@Controller('/order')
class OrderController:
    service: UserService

    @Get()
    def fn(self):
        return self.service.greet()
```

使用时通过 `self.service.greet()` 访问。前提是 `app1` 的模块已经被导入——**依赖顺序即导入顺序**，缺失依赖会在装饰时立即抛 `InjectFailException`。在根应用入口集中 import 各子应用模块（或通过导入子应用的 `app` 触发）即可保证顺序。

> 容器全局共享也意味着：不同子应用若注册了**同类型无名字**的 Bean，后注册者会替换前者并发出警告。多子应用并存时，建议用名字区分，或把同名类型约束在各自业务域内。

## 生命周期与数据库

- 每个子应用是独立的 `FastAPI` 实例，可拥有自己的 `lifespan`；`mount` 后由 Starlette 管理子应用生命周期，但 `mount` 不会自动进入子应用 lifespan，需要时在根应用的 lifespan 中显式进入（如 `async with app1.router.lifespan_context(app1):`）。
- Tortoise 连接是进程级的，通常在根应用（或统一的启动钩子）中用 `RegisterTortoise` 初始化一次即可，各子应用通过 `connection_name` 选择连接，见[Tortoise 工具](/guide/tortoise)。
- 需要在多个子应用间共享的请求级资源，用 `use_dep` 的 `yield` 依赖并显式设置 `scope`，不要存进全局单例。

## 最佳实践

1. 按业务域拆子应用，根应用只做 `mount` 与全局中间件/异常处理。
2. 在入口显式导入所有子应用模块，保证 Bean 注册顺序；不要依赖隐式副作用。
3. 跨子应用复用的 Service 放共享包，`@Injectable` 注册一次；同名实现用名字区分。
4. MCP 需要按业务隔离时，就让每个子应用拥有自己的 `/<prefix>/mcp`；需要统一入口时在根应用聚合。

## 下一步

- [Tortoise 工具](/guide/tortoise)：在子应用中使用数据库工具
- [MCP 工具](/guide/mcp)：子应用的 MCP 端点与自定义实例
- [所有 API](/api/application/provide-app)：`provide_app` 参数说明
````

#### `website/docs/zh/guide/tortoise.md`

- 状态：删除（以下为删除前完整内容），改动 +0 / -219

````markdown
# Tortoise 工具

`fastapi_boot.tortoise_utils` 基于 Tortoise ORM 提供声明式原生 SQL：SQL 写在装饰器参数里，业务值走参数化绑定。既可以当装饰器用，也可以直接调用。

## 准备

按数据库安装可选依赖（未安装时导入会失败）：

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
```

定义模型（建议放到独立模块，例如 `models.py`），并在应用启动时初始化连接。`Sql` 系列依赖 Tortoise 已初始化的连接：

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel
from tortoise import Model, Tortoise, fields
from fastapi_boot.core import provide_app


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    age = fields.IntField()

    class Meta:
        table = 'user'


class UserVO(BaseModel):
    id: int
    name: str
    age: int


class UserDTO(BaseModel):
    age: int


@asynccontextmanager
async def lifespan(app: FastAPI):
    # modules 里换成自己的模型模块路径
    await Tortoise.init(db_url='sqlite://db.sqlite3', modules={'models': ['models']})
    await Tortoise.generate_schemas()
    yield
    await Tortoise.close_connections()


app = provide_app(FastAPI(lifespan=lifespan), controllers=[...])
```

多数据库时，构造 `Sql` / `Select` 等传入 `connection_name` 指定连接（默认 `default`）。

## API 一览

| 装饰器   | 用途                           | 返回值                                  |
| -------- | ------------------------------ | --------------------------------------- |
| `Sql`    | 基础类，其他类都基于它         | `tuple[int, list[dict]]`               |
| `Select` | 查询                          | `M` / `list[M]` / `list[dict]` / `None`  |
| `Update` | 更新                          | `int`（受影响行数）                     |
| `Insert` | 插入                          | `int`（受影响行数）                     |
| `Delete` | 删除                          | `int`（受影响行数）                     |

其中 `M` 指 `pydantic.BaseModel` 或 Tortoise 的 `Model` 子类。`Update` / `Insert` / `Delete` 是 `Sql` 的语义化封装，固定返回受影响行数。

## 三种使用方式

以下示例从 `models` 模块导入上述类型（把模型定义放到 `models.py` 即可）。

### 装饰函数

返回值形态由函数注解决定：

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


@Select('select * from {table}').fill(table=User.Meta.table)
async def get_all_user() -> list[UserVO]: ...
```

### 装饰类方法

占位符可以引用方法/函数的任意参数（`self` 也在其中），适合把查询收敛到 DAO 类：

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Delete, Select
from models import User, UserDTO, UserVO


@Injectable
class UserDao:
    @Delete('delete from {table}').fill(table=User.Meta.table)
    async def clear(self) -> int: ...

    # {dto.age} 取方法参数
    @Select('select * from {table} where age > {dto.age}').fill(
        table=User.Meta.table
    )
    async def older_than(self, dto: UserDTO) -> list[UserVO]: ...
```

### 直接调用

不经过装饰器：

```python
from fastapi_boot.tortoise_utils import Select
from models import User, UserVO


async def get_by_name(name: str):
    return await (
        Select('select * from {table} where name={name}')
        .fill(table=User.Meta.table)
        .execute(UserVO, name=name)
    )
```

`execute()` 的第一个位置参数决定返回类型（省略则返回 `list[dict]`），其余关键字参数按占位符名绑定，同样走参数化查询，不需要为了传值去用 `fill`。注意 `expect` 是**仅限位置参数**。

## 返回值映射

`Select` 的返回形态由函数注解（装饰器用法）或 `execute(expect, ...)` 决定：

| 返回注解 / `expect`            | 返回值                                          |
| ------------------------------ | ----------------------------------------------- |
| 省略、`list`、`list[dict]`     | `list[dict]`                                    |
| `T`（`BaseModel` / `Model`）   | `T` 或 `None`；**多行时取第一条并发出警告**     |
| `list[T]`                      | `list[T]`                                       |

```python
# 单行：找不到返回 None；多行只取第一条并 warn
@Select('select * from {table} where id={id}').fill(table='user')
async def get_one(id: int) -> UserVO: ...
```

`Sql.execute(**kwds)` 始终返回 `(rows, list[dict])`；SQLite 下每行由 Tortoise 的 Row 转成 `dict`。`Insert` / `Update` / `Delete` 无论注解如何都返回 `int` 受影响行数。

## 占位符与参数绑定

SQL 里的 `{...}` 有两种填充方式，区别在于**是否参数化**：

| 写法              | 取值时机               | 是否参数化 | 适合                            |
| ----------------- | ---------------------- | ---------- | ------------------------------- |
| `.fill(**kwargs)` | 调用 `fill` 时直接字符串替换 | 否         | 表名、字段名、ORDER BY 列等结构 |
| 函数 / 方法参数   | 每次执行时取值         | 是         | 用户输入、动态条件              |
| `execute(**kwds)` | 直接调用时取值         | 是         | 同上                            |

占位符支持**属性与下标表达式**，取值来自被装饰函数/方法的实参、方法所属实例，或 `execute(**kwds)` 传入的关键字参数：`{dto.id}`、`{self.name}`、`{arr[0].a}`。

### 它是怎么工作的

框架会按当前数据库方言把 `{...}` 自动转换为对应占位符，执行时通过驱动做**参数化绑定**，因此用户输入天然不会产生 SQL 注入；`.fill()` 则是不带转义的直接字符串替换，只用于表名、字段名等结构。

### 安全红线

> **确定的表名、字段名等“SQL 结构”才允许 `fill`；任何来自用户/请求的业务值一律走函数参数或 `execute(**kwds)` 的参数化绑定。**

`fill` 不做任何转义，把用户输入直接交给它会导致 SQL 注入：

```python
# ❌ 危险：name 来自用户，直接字符串拼接
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ 安全：name 走参数化
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)
```

另外两点使用时机：

- `.fill()` 应在**首次装饰/执行之前**调用，之后再改 `{...}` 不会生效。
- 占位符支持 `{dto.id}`、`{self.name}`、`{arr[0].a}` 这类属性/下标表达式，取值来自方法实参或 `execute(**kwds)`；不要在模板里写复杂表达式或引用不存在的变量。

## 与依赖注入配合

DAO 上叠加 `@Injectable` 后，方法装饰器照常可用，Service 里像普通类一样注入：

```python
from fastapi_boot.core import Injectable


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table='user')
    async def get(self, id: int) -> UserVO: ...


@Injectable
class UserService:
    dao: UserDao

    async def find(self, id: int):
        return await self.dao.get(id)
```

由于 DAO 是进程级单例，方法装饰器只需在类定义时声明一次，可安全复用；`self` 也可作为占位符取值来源。

## 最佳实践

1. **结构用 `fill`，值用绑定**：表名/列名白名单化后 `fill`；所有用户输入走参数。
2. 查询集中在 DAO（`@Injectable`），Controller 只调用 Service/DAO，SQL 不散落在路由里。
3. 单条查询显式声明 `T | None`，并处理 `None`；列表查询声明 `list[T]`，注意多行告警。
4. 多数据源时在每个 `Sql`/`Select` 显式传 `connection_name`，避免连错库。
5. 在应用启动的 `lifespan` 中初始化与关闭 Tortoise 连接；热重载时注意重复 `init`。
6. 需要复杂查询（Join、聚合、分页）时优先 Tortoise ORM 的 QuerySet，原生 SQL 只用于 ORM 表达困难或性能敏感场景。

## 下一步

- [依赖注入](/guide/dependency-injection)：DAO 与 Service 的注册与注入
- [子应用](/guide/subapp)：多子应用共享进程级容器与连接
- [所有 API](/api/#tortoise-工具)：`Sql`、`Select`、`fill`、`execute` 参数
````

#### `website/docs/zh/guide/tortoise.mdx`

- 状态：新增，改动 +132 / -0

````mdx
import { ExampleBrowser } from '../../../components/ExampleBrowser';

# Tortoise 工具

`fastapi_boot.tortoise_utils` 基于 Tortoise ORM 提供声明式原生 SQL：SQL 写在装饰器参数里，业务值走参数化绑定，可装饰函数/方法，也可直接调用。

## 安装与初始化

```bash
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"       # 全部
```

`Sql` 系列依赖已初始化的 Tortoise 连接。`RegisterTortoise` 是异步上下文管理器，在 `FastAPI(lifespan=...)` 的 lifespan 中 `async with` 进入即可完成初始化与关闭。多数据库时给 `Sql` / `Select` 传 `connection_name`（默认 `default`）。

## 示例项目

最小示例的结构：根目录只有 `main.py`（创建应用并注册 `RegisterTortoise` lifespan）与 `src/` 目录，其余代码都在 `src/` 下：

- `main.py`：创建 `RegisterTortoise`，用 `@asynccontextmanager` 定义 lifespan 在其中 `async with _register: yield`，再通过 `provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])` 组装应用；末尾用 `if __name__ == '__main__': uvicorn.run('main:app', reload=True)` 启动，在根目录执行 `python main.py`（或 `uvicorn main:app`）即可运行。
- `src/config.py`：数据库连接与模型模块配置。
- `src/model.py`：`User` 模型（`Meta.table = 'user'`）。
- `src/schema.py`：`UserVO` / `UserDTO`。
- `src/dao.py`：三种写法都在这里——`UserDao` 的装饰方法、顶层函数 `query_older_than`、`UserDao.find_by_name` 的直接调用。
- `src/service.py`：`UserService`，通过类属性注入 `UserDao`。
- `src/controller.py`：`UserController`，调用 `UserService`。

下面的目录与代码区可以查看完整源码：

<ExampleBrowser lang="zh" project="tortoise" hideDebug hideGithub />

## 用法

`Sql` / `Select` / `Insert` / `Update` / `Delete` 都支持三种写法，示例项目里都有对应代码：

- **装饰 DAO 方法**：`src/dao.py` 中的 `UserDao`，配合 `@Injectable` 注入到 Service（推荐）
- **顶层函数装饰器**：`src/dao.py` 中的 `query_older_than`，普通函数同样可用，只是没有 `self`
- **直接调用**：`src/dao.py` 中 `UserDao.find_by_name`，`Select(...).fill(...).execute(期望类型, 参数...)`

各装饰器的参数与返回值见下方「返回值」及 API 页。

## 占位符表达式

SQL 里的 `{...}` 是占位符，值的来源有两种：

- `fill(...)`：直接字符串替换，不做转义；建议只用于表名等固定结构，避免传用户输入，因为会被原样拼进 SQL，有[SQL 注入](https://owasp.org/www-community/attacks/SQL_Injection)风险。
- 函数/方法参数或 `execute(...)` 关键字参数：以**函数/方法参数（包括 `self`）**为命名空间按 Python 表达式求值，结果作为参数化绑定的值传给数据库，可有效避免 SQL 注入。

```python
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserDTO, UserVO


@Injectable
class UserDao:
    min_age: int = 18

    @Select(
        'select * from {table} where age >= {self.min_age} and age < {age + 10} and name = {dto.name.upper()}'
    ).fill(table=User.Meta.table)
    async def search(self, dto: UserDTO, age: int) -> list[UserVO]: ...

    @Select('select * from {table} where id = {ids[0]}').fill(table=User.Meta.table)
    async def first_by_ids(self, ids: list[int]) -> UserVO: ...
```

提示：

- 支持参数名 `{age}`、属性 `{dto.name}` / `{self.min_age}`、下标 `{ids[0]}`、运算与函数调用 `{age + 10}` / `{dto.name.upper()}`、条件表达式等任意合法 Python 表达式。
- 表达式只能访问函数/方法参数（含 `self`）和 Python 内置函数，访问不到模块级全局变量；表名等固定结构仍用 `fill`。

## 返回值

| 装饰器 | 返回 |
| --- | --- |
| `Sql` | `tuple[int, list[dict]]`（影响行数、结果行列表） |
| `Select` | 按返回注解或 `expect` 映射：省略/`list`/`list[dict]` → `list[dict]`；`T` → `T` 或 `None`（多条取第一条并告警）；`list[T]` → `list[T]` |
| `Insert` / `Update` / `Delete` | `int`（受影响行数） |

完整签名、参数与实现原理见 API 页：

- [Sql](/api/tortoise/sql)：基础类，固定返回 `tuple[int, list[dict]]`
- [Select](/api/tortoise/select)：查询，按注解或 `expect` 映射为 `M` / `list[M]` / `list[dict]` / `None`
- [Insert](/api/tortoise/insert) / [Update](/api/tortoise/update) / [Delete](/api/tortoise/delete)：写操作，固定返回受影响行数 `int`

## 与依赖注入配合

DAO 加 `@Injectable` 后就是进程级单例，在 Service 中按普通依赖注入即可：

```python
@Injectable
class UserService:
    dao: UserDao

    async def list_adults(self) -> list[UserVO]:
        return await self.dao.older_than(18)
```

## 参数绑定与安全

> **只有确定的 SQL 结构才允许 `fill`；任何用户/请求带来的业务值一律走函数参数或 `execute` 的参数化绑定。** `fill` 不做转义：

```python
# ❌ name 来自用户，直接拼接（fill 不做转义）
Select('select * from {table} where name={name}').fill(table='user', name=name)

# ✅ 直接调用：name 走 execute 参数化绑定
Select('select * from {table} where name={name}').fill(table='user').execute(name=name)

# ✅ 函数/方法装饰器：{name} 从函数参数取值，同样走参数化绑定
@Select('select * from {table} where name={name}').fill(table='user')
async def get_by_name(name: str) -> UserVO: ...
```

DAO 方法装饰器同理，`{name}` 取方法参数 `self` 之外的入参（如 `async def get_by_name(self, name: str)`），不要改用 `fill(name=...)`。

`fill` 与 `execute` / 函数参数的完整区别、调用时机与安全规则见 [Sql](/api/tortoise/sql#参数绑定与安全)。

## 注意

- 单条查询声明具体类型 `T`（未命中时运行时返回 `None`，需自行判空；不要写 `T | None` / `Optional[T]`，当前实现不支持联合注解）；列表查询声明 `list[T]`。详见 [Select](/api/tortoise/select#注意)。
- 复杂 Join、聚合、分页优先用 Tortoise QuerySet，原生 SQL 留给 ORM 表达困难或性能敏感场景。

## 下一步

- [依赖注入](/guide/dependency-injection)：DAO 与 Service 的注册与注入
- [子应用](/guide/subapp)：多子应用共享进程级容器与连接
- [所有 API](/api/#tortoise-工具)：`Sql`、`Select`、`fill`、`execute` 参数
````

#### `website/docs/zh/index.md`

- 状态：修改，改动 +6 / -0

```markdown
---
pageType: home

hero:
  name: FastAPI Boot
  text: 简单易用、功能强大的 FastAPI 工具库
  tagline: 支持 CBV、依赖注入、声明式公共依赖与中间件，并可一键把接口暴露为 MCP 工具
  image:
    src: /favicon.png
    alt: FastAPI Boot 图标
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/
    - theme: alt
      text: 查看 API
      link: /api/
    - theme: alt
      text: 示例项目
      link: /examples/

features:
  - title: 无缝集成 FastAPI
    details: 完全继承 FastAPI 的能力，返回标准 FastAPI 实例，开箱即用，并支持通过 CLI 一键初始化项目。
  - title: CBV / FBV 自由混用
    details: 类视图与函数视图可以任意嵌套，@Prefix 按层组织路由与配置，路由层级关系更清晰。
  - title: 践行 IOC / DI / AOP
    details: 类属性声明即可完成依赖注入，无需手写装配代码；use_dep 抽取请求级公共依赖。
  - title: 公共依赖提取
    details: 结合多层 CBV，把重复的 Depends 提取为一行类属性，告别 endpoint 里的参数堆砌。
  - title: HTTP / WebSocket 中间件
    details: 洋葱模型、按层隔离，内置 HTTP 与 WebSocket 中间件支持，生命周期与异常处理沿用 FastAPI。
  - title: 按需暴露 MCP 工具
    details: 在普通 Controller 接口上叠加 @MCPTool() 即可注册为 MCP 工具，自动生成 Schema，支持自定义工具名与 FastMCP 实例共存。
  - title: 声明式原生 SQL
    details: 基于 Tortoise ORM 的 Sql/Select/Insert/Update/Delete，值参数化绑定，结构名用 fill 安全替换。
---
```

#### `website/docs/zh/release-notes/index.md`

- 状态：修改，改动 +6 / -0

```markdown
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
```

### 4.4 文档站组件与配置（website/）

#### `website/components/ApiDebugPanel.tsx`

- 状态：新增，改动 +257 / -0

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DebugConfig } from './exampleProjects';
import { labels } from './debugPanel/labels';
import { OperationItem } from './debugPanel/OperationItem';
import { GroupIcon } from './debugPanel/icons';
import { PanelHeader } from './debugPanel/PanelHeader';
import { TablesBlock } from './debugPanel/TablesBlock';
import { buildForms, extractOperations } from './debugPanel/schema';
import type { FormState, Lang, Operation } from './debugPanel/types';

export function ApiDebugPanel({
  lang = 'zh',
  config,
  onOpenCode,
}: {
  lang?: Lang;
  config: DebugConfig;
  onOpenCode?: (appKey: string, op: Operation) => void;
}) {
  const t = labels[lang];
  const [appKey, setAppKey] = useState<string>(config.apps[0].key);
  const currentApp = config.apps.find((app) => app.key === appKey) ?? config.apps[0];
  // 文档站全程使用内置 OpenAPI 快照，不发起真实后端请求
  const spec = currentApp.spec;
  const operations = useMemo(() => extractOperations(spec), [spec]);
  const groups = useMemo(() => {
    const grouped = new Map<string, Operation[]>();
    for (const op of operations) {
      const tag = op.tags[0] || t.otherGroup;
      const list = grouped.get(tag);
      if (list) list.push(op);
      else grouped.set(tag, [op]);
    }
    const order = config.tagOrder ?? [];
    const indexOf = (tag: string) => {
      const idx = order.indexOf(tag);
      return idx === -1 ? order.length : idx;
    };
    return Array.from(grouped, ([tag, ops]) => ({ tag, ops })).sort(
      (a, b) => indexOf(a.tag) - indexOf(b.tag),
    );
  }, [operations, t.otherGroup, config.tagOrder]);

  const [forms, setForms] = useState<Record<string, FormState>>(() =>
    buildForms(config.apps[0].spec),
  );
  // 示例项目的内存状态（书籍、用户、点餐数据）与请求生命周期一致，重置时恢复初始数据
  const mockStateRef = useRef<unknown>(config.createInitialState(lang));
  // 英文页面：分组名与接口描述映射（OpenAPI 快照本身为中文）
  const en = lang === 'en' ? config.en?.[appKey] : undefined;
  // 所有接口默认收起，由用户手动展开
  const [openKey, setOpenKey] = useState<string | null>(null);
  // 所有 tag 分组默认折叠
  const [expandedTags, setExpandedTags] = useState<string[]>([]);
  // 每次请求/重置后递增，驱动数据库表读取最新 mock 状态
  const [tableTick, setTableTick] = useState(0);
  const tables = config.tablesByApp?.[appKey] ?? [];
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  // 切换应用时重建表单，接口与分组保持全部收起
  useEffect(() => {
    setForms(buildForms(spec));
    setOpenKey(null);
    setExpandedTags([]);
  }, [spec, config]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  const updateForm = (key: string, patch: Partial<FormState>) => {
    setForms((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const toggleTag = (tag: string) =>
    setExpandedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );

  // 重置：所有参数、请求体、响应与错误信息恢复到内置快照的初始状态，并收起全部分组与接口
  const resetForms = () => {
    mockStateRef.current = config.createInitialState(lang);
    setForms(buildForms(spec));
    setOpenKey(null);
    setExpandedTags([]);
    setTableTick((n) => n + 1);
    showToast(t.resetDone);
  };

  const execute = async (op: Operation) => {
    const key = `${op.method} ${op.path}`;
    const form = forms[key];
    if (!form) return;

    if (form.body.trim()) {
      try {
        JSON.parse(form.body);
      } catch {
        updateForm(key, { error: t.invalidJson });
        return;
      }
    }

    const headers: Record<string, string> = {};
    for (const p of op.parameters) {
      if (p.in === 'header') {
        const value = form.params[p.name];
        if (value) headers[p.name] = value;
      }
    }

    updateForm(key, { loading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const mocked = config.mockRequest(
      appKey,
      op.method,
      op.path,
      form.params,
      form.body,
      mockStateRef.current,
      headers,
      lang,
    );
    updateForm(key, {
      loading: false,
      status: mocked.status,
      statusText: mocked.statusText,
      response: mocked.body,
      error: null,
    });
    // mock handler 原地修改了内存状态（插入/删除/更新），刷新表浏览
    setTableTick((n) => n + 1);
  };

  return (
    <aside className="ed" id="eb-debug-panel" aria-label={t.title}>
      <PanelHeader
        apps={config.apps}
        appKey={appKey}
        onAppChange={setAppKey}
        onReset={resetForms}
        labels={t}
      />

      <div className="ed-body">
        <div className="ed-count">{t.endpointCount(operations.length)}</div>
        <div className="ed-tag-list">
          {groups.map(({ tag, ops }) => {
            const isOpen = expandedTags.includes(tag);
            return (
              <div
                key={tag}
                className={`ed-tag-group${isOpen ? ' is-open' : ''}`}
              >
                <button
                  type="button"
                  className="ed-tag-toggle"
                  aria-expanded={isOpen}
                  onClick={() => toggleTag(tag)}
                >
                  <span className="ed-chevron" aria-hidden="true">
                    <svg viewBox="0 0 16 16" fill="none">
                      <path
                        d="M6 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="ed-tag-icon" aria-hidden="true">
                    <GroupIcon tag={tag} />
                  </span>
                  <span className="ed-tag-title">{en?.tags?.[tag] ?? tag}</span>
                  <span className="ed-tag-count">{ops.length}</span>
                </button>
                <div className="ed-collapse">
                  <div className="ed-collapse-inner">
                    <div className="ed-tag-ops">
                      {ops.map((op) => {
                        const key = `${op.method} ${op.path}`;
                        const form = forms[key];
                        if (!form) return null;
                        const purposeKey = `${op.method.toUpperCase()} ${op.path}`;
                        const displayOp = en?.purposes?.[purposeKey]
                          ? { ...op, purpose: en.purposes[purposeKey] }
                          : op;
                        return (
                          <OperationItem
                            key={key}
                            op={displayOp}
                            form={form}
                            open={openKey === key}
                            isMcpTool={
                              config.mcpToolKeys[appKey]?.has(
                                `${op.method.toUpperCase()} ${op.path}`,
                              ) ?? false
                            }
                            isAuth={op.parameters.some(
                              (p) =>
                                p.in === 'header' &&
                                p.name.toLowerCase() === 'authorization',
                            )}
                            labels={t}
                            onToggle={() => setOpenKey(openKey === key ? null : key)}
                            onChange={(patch) => updateForm(key, patch)}
                            onExecute={() => execute(op)}
                            onOpenCode={
                              onOpenCode ? () => onOpenCode(appKey, op) : undefined
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <TablesBlock
          key={appKey}
          tables={tables}
          state={mockStateRef.current}
          tick={tableTick}
          labels={t}
        />
      </div>

      {toast && (
        <div className="ed-toast" role="status">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M3.5 8.5l3 3 6-7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {toast}
        </div>
      )}
    </aside>
  );
}
```

#### `website/components/ExampleBrowser.tsx`

- 状态：新增，改动 +686 / -0

```tsx
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ApiDebugPanel } from './ApiDebugPanel';
import { EXAMPLE_PROJECTS, type ExampleProjectId } from './exampleProjects';
import type { Operation } from './debugPanel/types';
import '../styles/examples.css';

type Lang = 'zh' | 'en';

type FileEntry = { path: string; content: string };

type TreeNode = {
  name: string;
  path: string;
  type: 'dir' | 'file';
  children: TreeNode[];
};

const GITHUB_REPO = 'https://github.com/hfdy0935/fastapi-boot';

// 目录树中的路径相对项目源码根目录，GitHub 上需拼到 blob 路径下
function githubFileUrl(filePath: string, srcDir: string): string {
  const encoded = filePath.split('/').map(encodeURIComponent).join('/');
  return `${GITHUB_REPO}/blob/main/${srcDir}/${encoded}`;
}

const labels = {
  zh: {
    treeTitle: '文件结构',
    treeToggle: '文件目录',
    treeHide: '隐藏文件目录',
    treeShow: '显示文件目录',
    debugToggle: '接口调试',
    debugHide: '隐藏接口调试面板',
    debugShow: '显示接口调试面板',
    copy: '复制代码',
    copied: '已复制',
    copyPath: '复制文件路径',
    pathCopied: '已复制路径',
    github: 'GitHub 查看',
  },
  en: {
    treeTitle: 'Files',
    treeToggle: 'File tree',
    treeHide: 'Hide file tree',
    treeShow: 'Show file tree',
    debugToggle: 'API Debug',
    debugHide: 'Hide API debug panel',
    debugShow: 'Show API debug panel',
    copy: 'Copy',
    copied: 'Copied',
    copyPath: 'Copy file path',
    pathCopied: 'Path copied',
    github: 'View on GitHub',
  },
} as const;

function buildTree(files: FileEntry[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', type: 'dir', children: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join('/');
      let child = node.children.find((c) => c.name === part);
      if (!child) {
        child = {
          name: part,
          path,
          type: isFile ? 'file' : 'dir',
          children: [],
        };
        node.children.push(child);
      }
      node = child;
    });
  }
  const sort = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sort(n.children));
    return nodes;
  };
  return sort(root.children);
}

// 配色对齐 Trae 暗色主题（Dark+ 系）：控制流/import 紫、关键字蓝、字符串橙、注释绿、
// 函数/装饰器黄、类名/模块名青、变量/参数/self 浅蓝、数字浅绿
const TOKEN_RE =
  /(?<comment>#[^\n]*)|(?<string>"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(?<importFrom>\bfrom\s+(?<module>\.*[A-Za-z_][\w.]*)\s+import\b)|(?<importMod>\bimport\s+(?<moduleName>\.*[A-Za-z_][\w.]*))|(?<defName>\b(?:def|class)\b\s+(?<defIdent>[A-Za-z_]\w*))|(?<control>\b(?:if|elif|else|for|while|return|try|except|finally|with|yield|raise|pass|break|continue|lambda|and|or|in|is|not|from|import|as)\b)|(?<keyword>\b(?:async|await|global|nonlocal|assert|del|True|False|None)\b)|(?<decorator>@[A-Za-z_][\w.]*)|(?<number>\b\d+(?:\.\d+)?\b)|(?<callName>[A-Za-z_]\w*)(?=\s*\()|(?<bare>[A-Za-z_]\w*)/g;

type TokenSegment = { text: string; className?: string };

function tokenize(code: string): TokenSegment[] {
  const segments: TokenSegment[] = [];
  let last = 0;
  for (const match of code.matchAll(TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: code.slice(last, index) });
    const g = match.groups ?? {};
    const token = match[0];

    if (g.comment) {
      segments.push({ text: token, className: 'tok-comment' });
    } else if (g.string) {
      segments.push({ text: token, className: 'tok-string' });
    } else if (g.importFrom) {
      // from <module> import：from/import 紫，模块路径青
      const mod = g.module;
      const mid = token.indexOf(mod);
      segments.push({ text: token.slice(0, 4), className: 'tok-control' });
      segments.push({ text: token.slice(4, mid) });
      segments.push({ text: mod, className: 'tok-class' });
      segments.push({ text: token.slice(mid + mod.length), className: 'tok-control' });
    } else if (g.importMod) {
      // import <module>：import 紫，模块路径青
      const mod = g.moduleName;
      const mid = token.indexOf(mod);
      segments.push({ text: token.slice(0, mid), className: 'tok-control' });
      segments.push({ text: mod, className: 'tok-class' });
    } else if (g.defName) {
      // def/class 关键字蓝，名字按类（青）/函数（黄）着色
      const ident = g.defIdent;
      const mid = token.indexOf(ident);
      segments.push({ text: token.slice(0, mid), className: 'tok-keyword' });
      segments.push({
        text: ident,
        className: token.startsWith('class') ? 'tok-class' : 'tok-fn',
      });
    } else if (g.control) {
      segments.push({ text: token, className: 'tok-control' });
    } else if (g.keyword) {
      segments.push({ text: token, className: 'tok-keyword' });
    } else if (g.decorator) {
      segments.push({ text: token, className: 'tok-decorator' });
    } else if (g.number) {
      segments.push({ text: token, className: 'tok-number' });
    } else if (g.callName) {
      // 大写开头的调用视为类构造（青），其余为函数调用（黄）
      segments.push({
        text: token,
        className: /^[A-Z]/.test(token) ? 'tok-class' : 'tok-fn',
      });
    } else if (g.bare) {
      // 大写开头按类型/类名（青），其余按变量、参数、属性、self（浅蓝）
      segments.push({
        text: token,
        className: /^[A-Z]/.test(token) ? 'tok-class' : 'tok-variable',
      });
    } else {
      segments.push({ text: token });
    }
    last = index + token.length;
  }
  if (last < code.length) segments.push({ text: code.slice(last) });
  return segments;
}

function highlightLines(code: string): ReactNode[][] {
  const lines: ReactNode[][] = [[]];
  let key = 0;
  for (const segment of tokenize(code)) {
    const parts = segment.text.split('\n');
    parts.forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (!part) return;
      lines[lines.length - 1].push(
        segment.className ? (
          <span key={key++} className={segment.className}>
            {part}
          </span>
        ) : (
          part
        ),
      );
    });
  }
  return lines;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`eb-chevron${open ? ' is-open' : ''}`}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
    >
      <path d="M4 2.5L7.5 6L4 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function TreeToggleIcon() {
  // 图标恒定（与调试面板开关一致），开/关状态仅通过 is-open 的颜色区分
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M2.5 4h11M2.5 8h11M2.5 12h11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function DebugPanelIcon() {
  return (
    <svg className="eb-debug-icon" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 2.5v11" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg className="eb-icon eb-icon-folder" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M1.5 4.5a1 1 0 0 1 1-1h3.2l1.4 1.6h6.4a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-12a1 1 0 0 1-1-1v-7.6Z" />
    </svg>
  );
}

function PythonIcon() {
  // 取自 Material Icon Theme 扩展 icons/python.svg（官方蓝黄双色 Python 标识，#0288d1 / #fdd835）
  return (
    <svg className="eb-icon" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#0288d1"
        d="M9.86 2A2.86 2.86 0 0 0 7 4.86v1.68h4.29c.39 0 .71.57.71.96H4.86A2.86 2.86 0 0 0 2 10.36v3.781a2.86 2.86 0 0 0 2.86 2.86h1.18v-2.68a2.85 2.85 0 0 1 2.85-2.86h5.25c1.58 0 2.86-1.271 2.86-2.851V4.86A2.86 2.86 0 0 0 14.14 2zm-.72 1.61c.4 0 .72.12.72.71s-.32.891-.72.891c-.39 0-.71-.3-.71-.89s.32-.711.71-.711"
      />
      <path
        fill="#fdd835"
        d="M17.959 7v2.68a2.85 2.85 0 0 1-2.85 2.859H9.86A2.85 2.85 0 0 0 7 15.389v3.75a2.86 2.86 0 0 0 2.86 2.86h4.28A2.86 2.86 0 0 0 17 19.14v-1.68h-4.291c-.39 0-.709-.57-.709-.96h7.14A2.86 2.86 0 0 0 22 13.64V9.86A2.86 2.86 0 0 0 19.14 7zM8.32 11.513l-.004.004.038-.004zm6.54 7.276c.39 0 .71.3.71.89a.71.71 0 0 1-.71.71c-.4 0-.72-.12-.72-.71s.32-.89.72-.89"
      />
    </svg>
  );
}

type TreeProps = {
  nodes: TreeNode[];
  depth: number;
  selected: string;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  onSelect: (path: string) => void;
};

function TreeNodes({ nodes, depth, selected, expanded, onToggle, onSelect }: TreeProps) {
  return (
    <>
      {nodes.map((node) => {
        if (node.type === 'dir') {
          const open = expanded.has(node.path);
          return (
            <div key={node.path}>
              <button
                type="button"
                className="eb-node"
                style={{ paddingLeft: 6 + depth * 5 }}
                onClick={() => onToggle(node.path)}
              >
                <Chevron open={open} />
                <FolderIcon />
                <span className="eb-name">{node.name}</span>
              </button>
              <div className={`eb-collapse${open ? ' is-open' : ''}`}>
                <div className="eb-collapse-inner">
                  <div className="eb-children">
                    <TreeNodes
                      nodes={node.children}
                      depth={depth + 1}
                      selected={selected}
                      expanded={expanded}
                      onToggle={onToggle}
                      onSelect={onSelect}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        }
        return (
          <button
            key={node.path}
            type="button"
            className={`eb-node${selected === node.path ? ' is-active' : ''}`}
            style={{ paddingLeft: 6 + depth * 5 }}
            onClick={() => onSelect(node.path)}
          >
            <span className="eb-chevron-spacer" />
            <PythonIcon />
            <span className="eb-name">{node.name}</span>
          </button>
        );
      })}
    </>
  );
}

const TREE_COLLAPSED_KEY = 'eb-tree-collapsed';
const DEBUG_COLLAPSED_KEY = 'eb-debug-collapsed';

function readStoredFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function ExampleBrowser({
  lang = 'zh',
  project = 'feature',
  hideDebug = false,
  hideGithub = false,
}: {
  lang?: Lang;
  project?: ExampleProjectId;
  // 只展示目录与代码区：不渲染调试面板与调试开关
  hideDebug?: boolean;
  // 不显示「GitHub 查看」按钮
  hideGithub?: boolean;
}) {
  const t = labels[lang];
  const projectConfig = EXAMPLE_PROJECTS[project];
  const files = projectConfig.files as FileEntry[];
  const tree = useMemo(() => buildTree(files), [files]);
  const contentMap = useMemo(() => new Map(files.map((f) => [f.path, f.content])), [files]);

  const defaultPath =
    files.find((f) => f.path === 'main.py')?.path ??
    files.find((f) => f.path.endsWith('/main.py'))?.path ??
    files.find((f) => f.path === 'app.py')?.path ??
    files.find((f) => f.path.endsWith('/app.py'))?.path ??
    files[0]?.path ??
    '';
  const [selected, setSelected] = useState(defaultPath);
  const [copied, setCopied] = useState(false);
  const [pathCopied, setPathCopied] = useState(false);
  const pathCopyTimer = useRef<number | null>(null);
  const [codeTarget, setCodeTarget] = useState<{ startLine: number; endLine: number } | null>(
    null,
  );
  const codeScrollRef = useRef<HTMLDivElement>(null);

  const initialExpanded = useMemo(() => {
    const dirs = new Set<string>();
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.type === 'dir') {
          dirs.add(n.path);
          walk(n.children);
        }
      }
    };
    walk(tree);
    return dirs;
  }, [tree]);
  const [expanded, setExpanded] = useState<Set<string>>(initialExpanded);
  // 窄屏（≤900px）下目录变为悬浮抽屉，默认收起
  const [treeOpen, setTreeOpen] = useState(false);
  // 宽屏（>900px）下常驻目录列的收起态；调试面板全断点可收起
  const [treeCollapsed, setTreeCollapsed] = useState(() => readStoredFlag(TREE_COLLAPSED_KEY));
  const [debugCollapsed, setDebugCollapsed] = useState(() => readStoredFlag(DEBUG_COLLAPSED_KEY));
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const update = () => setIsNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // 折叠偏好持久化，刷新后保持
  useEffect(() => {
    try {
      window.localStorage.setItem(TREE_COLLAPSED_KEY, treeCollapsed ? '1' : '0');
      // 隐藏调试面板时不写入共享的折叠偏好，避免影响示例页
      if (!hideDebug) {
        window.localStorage.setItem(DEBUG_COLLAPSED_KEY, debugCollapsed ? '1' : '0');
      }
    } catch {
      // 隐私模式等场景忽略写入失败
    }
  }, [treeCollapsed, debugCollapsed, hideDebug]);

  const onToggleTree = () => {
    // 窄屏目录是悬浮抽屉，开关管 treeOpen；宽屏收起常驻列
    if (isNarrow) setTreeOpen((v) => !v);
    else setTreeCollapsed((v) => !v);
  };

  // 示例浏览器根节点：宽屏下高度约为一整屏
  const ebRef = useRef<HTMLDivElement>(null);

  // 宽屏（>1200px）下让三栏区域约占一整屏高度；中/窄屏由 CSS 断点固定高度
  const [fillHeight, setFillHeight] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = ebRef.current;
    if (!el) return;
    const compute = () => {
      if (!window.matchMedia('(min-width: 1201px)').matches) {
        setFillHeight(undefined);
        return;
      }
      // 卡片高度≈一整屏：扣除 sticky 吸顶导航高度与底部留白，不受上方说明区位置影响
      const nav = document.querySelector('.rspress-nav');
      const navHeight = nav ? Math.round(nav.getBoundingClientRect().height) : 72;
      const BOTTOM_GAP = 16;
      setFillHeight(Math.max(420, Math.round(window.innerHeight - navHeight - BOTTOM_GAP)));
    };
    compute();
    window.addEventListener('resize', compute);
    if (document.fonts?.ready) {
      document.fonts.ready.then(compute).catch(() => {});
    }
    return () => window.removeEventListener('resize', compute);
  }, []);

  useEffect(() => {
    if (!treeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTreeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [treeOpen]);

  const content = contentMap.get(selected) ?? '';
  const highlightedLines = useMemo(() => highlightLines(content), [content]);
  const lineCount = content.split('\n').length;
  const githubUrl = githubFileUrl(selected, projectConfig.srcDir);
  const isTargetLine = (line: number) =>
    codeTarget !== null && line >= codeTarget.startLine && line <= codeTarget.endLine;

  useEffect(() => {
    if (!codeTarget) return;
    const el = codeScrollRef.current;
    if (!el) return;
    const lineEl = el.querySelector('.eb-code-line.is-target') as HTMLElement | null;
    if (!lineEl) return;
    const top =
      lineEl.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTo({ top: Math.max(0, top - 80), behavior: 'smooth' });
  }, [selected, codeTarget]);

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleSelect = (path: string) => {
    setSelected(path);
    setCodeTarget(null);
    setTreeOpen(false);
  };

  const openEndpointCode = (appKey: string, op: Operation) => {
    const location =
      projectConfig.endpointMap[appKey]?.[`${op.method.toUpperCase()} ${op.path}`];
    if (!location) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      const parts = location.file.split('/');
      for (let i = 1; i < parts.length; i++) {
        next.add(parts.slice(0, i).join('/'));
      }
      return next;
    });
    setSelected(location.file);
    setCodeTarget({ startLine: location.startLine, endLine: location.endLine });
    setTreeOpen(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const copyPath = async () => {
    try {
      await navigator.clipboard.writeText(selected);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = selected;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setPathCopied(true);
    if (pathCopyTimer.current) window.clearTimeout(pathCopyTimer.current);
    pathCopyTimer.current = window.setTimeout(() => setPathCopied(false), 1500);
  };

  return (
    <div
      className={`eb${treeCollapsed ? ' is-tree-collapsed' : ''}${
        hideDebug || debugCollapsed ? ' is-debug-collapsed' : ''
      }`}
      ref={ebRef}
      style={
        {
          ...(fillHeight ? { height: `${fillHeight}px` } : {}),
        } as CSSProperties
      }
    >
      <div
        className={`eb-tree-backdrop${treeOpen ? ' is-open' : ''}`}
        onClick={() => setTreeOpen(false)}
        aria-hidden
      />
      <aside
        id="eb-tree"
        className={`eb-tree${treeOpen ? ' is-open' : ''}`}
        aria-label={t.treeTitle}
        aria-hidden={isNarrow ? !treeOpen : treeCollapsed}
      >
        <div className="eb-tree-head">{t.treeTitle}</div>
        <div className="eb-tree-scroll">
          <TreeNodes
            nodes={tree}
            depth={0}
            selected={selected}
            expanded={expanded}
            onToggle={toggle}
            onSelect={handleSelect}
          />
        </div>
      </aside>
      <section className="eb-main">
        <div className="eb-bar">
          <button
            type="button"
            className={`eb-tree-toggle${
              isNarrow ? (treeOpen ? ' is-open' : '') : treeCollapsed ? '' : ' is-open'
            }`}
            onClick={onToggleTree}
            aria-label={isNarrow ? t.treeToggle : treeCollapsed ? t.treeShow : t.treeHide}
            aria-expanded={isNarrow ? treeOpen : !treeCollapsed}
            aria-controls="eb-tree"
            title={isNarrow ? t.treeToggle : treeCollapsed ? t.treeShow : t.treeHide}
          >
            <TreeToggleIcon />
          </button>
          <span className="eb-path-wrap">
            <span className="eb-path">{selected}</span>
            <button
              type="button"
              className={`eb-path-copy${pathCopied ? ' is-done' : ''}`}
              onClick={copyPath}
              title={pathCopied ? t.pathCopied : t.copyPath}
              aria-label={t.copyPath}
            >
              {pathCopied ? (
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 8.5l3 3 6-7"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect
                    x="5.5"
                    y="5.5"
                    width="7.5"
                    height="7.5"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                  <path
                    d="M10.5 3.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5v5A1.5 1.5 0 0 0 4 10"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </span>
          <div className="eb-actions">
            {!hideDebug && (
              <button
                type="button"
                className={`eb-btn eb-debug-toggle${debugCollapsed ? '' : ' is-active'}`}
                onClick={() => setDebugCollapsed((v) => !v)}
                aria-expanded={!debugCollapsed}
                aria-controls="eb-debug-panel"
                title={debugCollapsed ? t.debugShow : t.debugHide}
              >
                <DebugPanelIcon />
                <span className="eb-debug-label">{t.debugToggle}</span>
              </button>
            )}
            <button
              type="button"
              className={`eb-btn${copied ? ' is-done' : ''}`}
              onClick={copy}
            >
              {copied ? t.copied : t.copy}
            </button>
            {!hideGithub && (
            <a
              className="eb-btn eb-github-btn"
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              title={t.github}
              aria-label={t.github}
            >
              <svg
                className="eb-github-icon"
                viewBox="0 0 16 16"
                width="13"
                height="13"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
              <span className="eb-github-label">{t.github}</span>
            </a>
            )}
          </div>
        </div>
        <div className="eb-code-scroll" ref={codeScrollRef}>
          <div className="eb-gutter" aria-hidden="true">
            {Array.from({ length: lineCount }, (_, i) => (
              <span key={i} className={isTargetLine(i + 1) ? 'is-target' : undefined}>
                {i + 1}
              </span>
            ))}
          </div>
          <pre className="eb-code">
            <code>
              {highlightedLines.map((nodes, i) => (
                <span
                  key={i}
                  className={`eb-code-line${isTargetLine(i + 1) ? ' is-target' : ''}`}
                >
                  {nodes.length > 0 ? nodes : '\u200b'}
                </span>
              ))}
            </code>
          </pre>
        </div>
      </section>
      {!hideDebug && projectConfig.debug && (
        <ApiDebugPanel
          lang={lang}
          config={projectConfig.debug}
          onOpenCode={openEndpointCode}
        />
      )}
    </div>
  );
}
```

#### `website/components/debugPanel/HoverHint.tsx`

- 状态：新增，改动 +153 / -0

```tsx
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

type HoverHintProps = {
  content: string;
  children: ReactNode;
  className?: string;
  // 仅在文本被省略号截断（实际溢出）时才显示提示
  onlyWhenOverflow?: boolean;
};

type HintPos = {
  left: number;
  top: number;
  arrowLeft: number;
  placement: 'top' | 'bottom';
};

// Ant Design Tooltip 风格：延迟出现、深色气泡 + 箭头、缩放淡入、视口避让
const SHOW_DELAY = 100;
const HIDE_DELAY = 100;
const GAP = 8;
const VIEWPORT_MARGIN = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// 挂在 body 下的固定定位提示，避免被折叠卡片/滚动容器裁剪
export function HoverHint({
  content,
  children,
  className,
  onlyWhenOverflow = false,
}: HoverHintProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const showTimer = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<HintPos | null>(null);

  const clearTimers = () => {
    if (showTimer.current) {
      window.clearTimeout(showTimer.current);
      showTimer.current = null;
    }
    if (hideTimer.current) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const canShow = () => {
    const el = ref.current;
    if (!el) return false;
    if (onlyWhenOverflow) {
      const target = el.firstElementChild as HTMLElement | null;
      if (!target || target.scrollWidth <= target.clientWidth) return false;
    }
    return true;
  };

  const scheduleShow = () => {
    if (!canShow()) return;
    clearTimers();
    showTimer.current = window.setTimeout(() => setOpen(true), SHOW_DELAY);
  };

  const scheduleHide = () => {
    clearTimers();
    hideTimer.current = window.setTimeout(() => setOpen(false), HIDE_DELAY);
  };

  // 打开后测量气泡尺寸，计算上下翻转、水平避让与箭头位置
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const tip = tipRef.current;
    if (!el || !tip) return;
    const rect = el.getBoundingClientRect();
    const tipW = tip.offsetWidth;
    const tipH = tip.offsetHeight;
    const placement: 'top' | 'bottom' =
      rect.top - GAP - tipH < VIEWPORT_MARGIN ? 'bottom' : 'top';
    const targetCenter = rect.left + rect.width / 2;
    const half = tipW / 2;
    const centerX = clamp(
      targetCenter,
      half + VIEWPORT_MARGIN,
      window.innerWidth - half - VIEWPORT_MARGIN,
    );
    const left = centerX - half;
    const top = placement === 'top' ? rect.top - GAP - tipH : rect.bottom + GAP;
    const arrowLeft = clamp(targetCenter - left, 12, Math.max(tipW - 12, 12));
    setPos({ left, top, arrowLeft, placement });
  }, [open, content]);

  // 关闭后清空位置，下次打开重新测量
  useEffect(() => {
    if (!open) setPos(null);
  }, [open]);

  return (
    <>
      <span
        ref={ref}
        className={className}
        onMouseEnter={scheduleShow}
        onMouseLeave={scheduleHide}
        onFocus={() => {
          if (canShow()) {
            clearTimers();
            setOpen(true);
          }
        }}
        onBlur={scheduleHide}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            className={`ed-hint ed-hint-${pos?.placement ?? 'top'}${pos ? ' is-open' : ''
              }`}
            style={
              pos
                ? ({ left: pos.left, top: pos.top } as CSSProperties)
                : { left: 0, top: 0, visibility: 'hidden' }
            }
            role="tooltip"
          >
            {content}
            <span
              className="ed-hint-arrow"
              style={{ left: pos?.arrowLeft ?? 12 }}
              aria-hidden="true"
            />
          </div>,
          document.body,
        )}
    </>
  );
}
```

#### `website/components/debugPanel/OperationItem.tsx`

- 状态：新增，改动 +250 / -0

```tsx
import { HoverHint } from './HoverHint';
import type { DebugLabels } from './labels';
import type { FormState, Operation, Param } from './types';

const AUTH_PREFIX = 'Bearer ';

type ParamFieldsProps = {
  title: string;
  params: Param[];
  form: FormState;
  onChange: (patch: Partial<FormState>) => void;
  headerHint?: string;
};

function ParamFields({ title, params, form, onChange, headerHint }: ParamFieldsProps) {
  if (params.length === 0) return null;
  const setValue = (name: string, value: string) => {
    onChange({ params: { ...form.params, [name]: value } });
  };
  return (
    <div className="ed-group">
      <div className="ed-group-title">{title}</div>
      {params.map((p) => {
        const isAuthHeader =
          p.in === 'header' && p.name.toLowerCase() === 'authorization';
        const rawValue = form.params[p.name] ?? '';
        const authId = rawValue.startsWith(AUTH_PREFIX)
          ? rawValue.slice(AUTH_PREFIX.length)
          : rawValue;
        return (
          <div key={p.name} className="ed-field">
            <span className="ed-field-name">
              {p.name}
              {p.required && <em>*</em>}
              {isAuthHeader && headerHint && (
                <HoverHint content={headerHint}>
                  <span className="ed-field-hint" tabIndex={0} role="button">
                    ?
                  </span>
                </HoverHint>
              )}
            </span>
            {isAuthHeader ? (
              <span className="ed-input ed-auth-input">
                <span className="ed-auth-prefix">Bearer</span>
                <input
                  type="text"
                  value={authId}
                  placeholder="1"
                  spellCheck={false}
                  onChange={(e) => setValue(p.name, AUTH_PREFIX + e.target.value)}
                />
              </span>
            ) : (
              <span className="ed-input">
                <input
                  type="text"
                  value={rawValue}
                  spellCheck={false}
                  onChange={(e) => setValue(p.name, e.target.value)}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

type OperationItemProps = {
  op: Operation;
  form: FormState;
  open: boolean;
  isMcpTool: boolean;
  isAuth: boolean;
  labels: DebugLabels;
  onToggle: () => void;
  onChange: (patch: Partial<FormState>) => void;
  onExecute: () => void;
  onOpenCode?: () => void;
};

export function OperationItem({
  op,
  form,
  open,
  isMcpTool,
  isAuth,
  labels,
  onToggle,
  onChange,
  onExecute,
  onOpenCode,
}: OperationItemProps) {
  const pathParams = op.parameters.filter((p) => p.in === 'path');
  const queryParams = op.parameters.filter((p) => p.in === 'query');
  const headerParams = op.parameters.filter((p) => p.in === 'header');

  return (
    <div className={`ed-op${open ? ' is-open' : ''}`}>
      <div className="ed-op-head">
        <button
          type="button"
          className="ed-op-toggle"
          aria-expanded={open}
          onClick={onToggle}
        >
          <span className={`ed-badge ed-m-${op.method.toLowerCase()}`}>
            {op.method.toUpperCase()}
          </span>
          <span className="ed-op-main">
            <HoverHint
              content={op.path}
              className="ed-op-path-wrap"
              onlyWhenOverflow
            >
              <span className="ed-op-path">{op.path}</span>
            </HoverHint>
            <span className="ed-op-sub">
              <HoverHint
                content={op.purpose}
                className="ed-op-purpose-wrap"
                onlyWhenOverflow
              >
                <span className="ed-op-purpose">{op.purpose}</span>
              </HoverHint>
            </span>
          </span>
          {(isAuth || isMcpTool) && (
            <span className="ed-op-tags">
              {isAuth && (
                <HoverHint content={labels.authHint}>
                  <span className="ed-auth-tag">{labels.authTag}</span>
                </HoverHint>
              )}
              {isMcpTool && (
                <HoverHint content={labels.mcpToolHint}>
                  <span className="ed-mcp-tag">{labels.mcpTag}</span>
                </HoverHint>
              )}
            </span>
          )}
          <span className="ed-op-chevron" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none">
              <path
                d="M6 4l4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
        {onOpenCode && (
          <button
            type="button"
            className="ed-op-code-btn"
            title={labels.viewCode}
            aria-label={labels.viewCode}
            onClick={onOpenCode}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9 3.5l-2 9"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>

      <div className="ed-collapse">
        <div className="ed-collapse-inner">
          <div className="ed-op-body">
            <ParamFields
              title={labels.pathParams}
              params={pathParams}
              form={form}
              onChange={onChange}
            />
            <ParamFields
              title={labels.queryParams}
              params={queryParams}
              form={form}
              onChange={onChange}
            />
            <ParamFields
              title={labels.headerParams}
              params={headerParams}
              form={form}
              onChange={onChange}
              headerHint={labels.authHeaderHint}
            />

            {op.requestBody && (
              <div className="ed-group">
                <div className="ed-group-title">{labels.body}</div>
                <textarea
                  className="ed-textarea"
                  spellCheck={false}
                  rows={7}
                  value={form.body}
                  onChange={(e) => onChange({ body: e.target.value })}
                />
              </div>
            )}

            <div className="ed-actions">
              <button
                type="button"
                className="ed-execute"
                disabled={form.loading}
                onClick={onExecute}
              >
                {form.loading && <span className="ed-spinner" aria-hidden="true" />}
                {form.loading ? labels.executing : labels.execute}
              </button>
            </div>

            <div className="ed-response">
              <div className="ed-response-head">
                <span className="ed-group-title">{labels.response}</span>
                {form.status !== null && (
                  <span
                    className={`ed-status-tag${form.status < 400 ? ' is-ok' : ' is-err'}`}
                  >
                    {form.status} {form.statusText}
                  </span>
                )}
              </div>
              {form.error && <span className="ed-error-text">{form.error}</span>}
              {form.response ? (
                <pre className="ed-response-body">{form.response}</pre>
              ) : (
                !form.error && (
                  <div className="ed-no-response">{labels.noResponse}</div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

#### `website/components/debugPanel/PanelHeader.tsx`

- 状态：新增，改动 +63 / -0

```tsx
import type { DebugLabels } from './labels';
import type { AppKey } from './types';

type PanelHeaderProps = {
  apps: { key: AppKey; label: string }[];
  appKey: AppKey;
  onAppChange: (app: AppKey) => void;
  onReset: () => void;
  labels: DebugLabels;
};

export function PanelHeader({
  apps,
  appKey,
  onAppChange,
  onReset,
  labels,
}: PanelHeaderProps) {
  return (
    <div className="ed-head">
      <span className="ed-title">{labels.title}</span>
      <span className="ed-mock-badge" title={labels.mockMode}>
        <span className="ed-mock-dot" aria-hidden="true" />
        Mock
      </span>
      {apps.length > 1 && (
        <div className="ed-tabs" role="tablist">
          {apps.map((app) => (
            <button
              key={app.key}
              type="button"
              role="tab"
              aria-selected={app.key === appKey}
              className={`ed-tab${app.key === appKey ? ' is-active' : ''}`}
              onClick={() => onAppChange(app.key)}
            >
              {app.label}
            </button>
          ))}
        </div>
      )}
      <div className="ed-head-actions">
        <button
          type="button"
          className="ed-reset-btn"
          onClick={onReset}
          title={labels.reset}
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {labels.reset}
        </button>
      </div>
    </div>
  );
}
```

#### `website/components/debugPanel/TablesBlock.tsx`

- 状态：新增，改动 +137 / -0

```tsx
import { useMemo, useState } from 'react';
import type { TableConfig } from '../exampleProjects';
import { HoverHint } from './HoverHint';
import { TableIcon } from './icons';
import type { DebugLabels } from './labels';

type TablesBlockProps = {
  tables: TableConfig[];
  state: unknown;
  // 每次调试请求或重置后递增，驱动表格读取最新 mock 状态
  tick: number;
  labels: DebugLabels;
};

export function TablesBlock({ tables, state, tick, labels }: TablesBlockProps) {
  const [expanded, setExpanded] = useState<string[]>([]);

  const rowsByTable = useMemo(() => {
    const map = new Map<string, Record<string, unknown>[]>();
    for (const table of tables) {
      map.set(table.name, table.getRows(state));
    }
    return map;
    // tick 变化时重新读取原地更新的 mock state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables, state, tick]);

  if (tables.length === 0) return null;

  const toggle = (name: string) =>
    setExpanded((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );

  return (
    <div className="ed-tables">
      <div className="ed-count ed-table-count">{labels.tableCount(tables.length)}</div>
      {tables.map((table) => {
        const rows = rowsByTable.get(table.name) ?? [];
        const isOpen = expanded.includes(table.name);
        // 全为数值的列右对齐并使用等宽数字，避免 id/数量列参差不齐
        const columns = table.columns.map((col) => {
          const values = rows.map((row) => row[col.key]);
          const hasValue = values.some((v) => v !== null && v !== undefined);
          const numeric =
            hasValue &&
            values.every(
              (v) => v === null || v === undefined || typeof v === 'number',
            );
          return { ...col, numeric };
        });
        return (
          <div
            key={table.name}
            className={`ed-table-item${isOpen ? ' is-open' : ''}`}
          >
            <button
              type="button"
              className="ed-table-toggle"
              aria-expanded={isOpen}
              onClick={() => toggle(table.name)}
            >
              <span className="ed-chevron" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <path
                    d="M6 4l4 4-4 4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="ed-table-icon" aria-hidden="true">
                <TableIcon name={table.name} />
              </span>
              <span className="ed-table-name">{table.name}</span>
              <span className="ed-tag-count">{rows.length}</span>
            </button>
            <div className="ed-collapse">
              <div className="ed-collapse-inner">
                {rows.length === 0 ? (
                  <div className="ed-table-empty">{labels.emptyTable}</div>
                ) : (
                  <div className="ed-table-wrap">
                    <table className="ed-table">
                      <thead>
                        <tr>
                          {columns.map((col) => (
                            <th
                              key={col.key}
                              className={col.numeric ? 'is-num' : undefined}
                            >
                              <span className="ed-th-inner">
                                {col.title}
                                {col.primaryKey && (
                                  <HoverHint content={labels.pkHint}>
                                    <span className="ed-pk-tag">{labels.pkTag}</span>
                                  </HoverHint>
                                )}
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, index) => (
                          <tr key={String(row.id ?? index)}>
                            {columns.map((col) => {
                              const value = row[col.key];
                              return (
                                <td
                                  key={col.key}
                                  className={col.numeric ? 'is-num' : undefined}
                                >
                                  {value === null || value === undefined ? (
                                    <span className="ed-cell-null">NULL</span>
                                  ) : (
                                    String(value)
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

#### `website/components/debugPanel/constants.ts`

- 状态：新增，改动 +1 / -0

```typescript
export const METHODS = ['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'trace'];
```

#### `website/components/debugPanel/icons.tsx`

- 状态：新增，改动 +69 / -0

```tsx
import type { ReactNode } from 'react';

function UserIcon() {
  return (
    <>
      <circle cx="8" cy="5.5" r="2.5" />
      <path d="M3 13c.6-2.2 2.5-3.5 5-3.5s4.4 1.3 5 3.5" />
    </>
  );
}

function DishIcon() {
  return (
    <>
      <path d="M2.5 8.5h11a5.5 5.5 0 0 1-11 0z" />
      <path d="M5.5 8.5c0-2 1-3.5 2.5-3.5s2.5 1.5 2.5 3.5" />
    </>
  );
}

function OrderIcon() {
  return (
    <>
      <rect x="3.5" y="2.5" width="9" height="11" rx="1.5" />
      <path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3" />
    </>
  );
}

function FolderIcon() {
  return (
    <path d="M2.5 4.5A1.5 1.5 0 0 1 4 3h2.6l1.4 1.5H12A1.5 1.5 0 0 1 13.5 6v5.5A1.5 1.5 0 0 1 12 13H4a1.5 1.5 0 0 1-1.5-1.5z" />
  );
}

function GridIcon() {
  return (
    <>
      <rect x="2.5" y="4.5" width="11" height="7" rx="1" />
      <path d="M2.5 8h11M6.5 4.5v7" />
    </>
  );
}

function IconShell({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

// 接口分组图标：按 tag 名称匹配，未知分组使用文件夹图标
export function GroupIcon({ tag }: { tag: string }) {
  const name = tag.toLowerCase();
  if (name.includes('用户') || name.includes('user')) return <IconShell><UserIcon /></IconShell>;
  if (name.includes('菜品') || name.includes('dish') || name.includes('menu')) return <IconShell><DishIcon /></IconShell>;
  if (name.includes('订单') || name.includes('order')) return <IconShell><OrderIcon /></IconShell>;
  return <IconShell><FolderIcon /></IconShell>;
}

// 数据表图标：按表名匹配，未知表使用网格图标
export function TableIcon({ name }: { name: string }) {
  const table = name.toLowerCase();
  if (table.includes('user')) return <IconShell><UserIcon /></IconShell>;
  if (table.includes('dish') || table.includes('menu')) return <IconShell><DishIcon /></IconShell>;
  if (table.includes('order')) return <IconShell><OrderIcon /></IconShell>;
  return <IconShell><GridIcon /></IconShell>;
}
```

#### `website/components/debugPanel/labels.ts`

- 状态：新增，改动 +86 / -0

```typescript
import type { Lang } from './types';

export type DebugLabels = {
  title: string;
  mockMode: string;
  reset: string;
  resetDone: string;
  mcpTag: string;
  mcpToolHint: string;
  pkTag: string;
  pkHint: string;
  authTag: string;
  authHint: string;
  pathParams: string;
  queryParams: string;
  headerParams: string;
  authHeaderHint: string;
  body: string;
  execute: string;
  executing: string;
  response: string;
  noResponse: string;
  invalidJson: string;
  viewCode: string;
  otherGroup: string;
  endpointCount: (n: number) => string;
  tableCount: (n: number) => string;
  emptyTable: string;
};

export const labels: Record<Lang, DebugLabels> = {
  zh: {
    title: '接口调试',
    mockMode: '模拟数据',
    reset: '重置',
    resetDone: '重置成功',
    mcpTag: 'MCP',
    mcpToolHint: '已暴露为 MCP 工具',
    pkTag: 'PK',
    pkHint: '主键',
    authTag: 'Auth',
    authHint: '需要认证：在 Authorization 请求头填写 Bearer <用户ID>',
    pathParams: '路径参数',
    queryParams: '查询参数',
    headerParams: '请求头',
    authHeaderHint: '格式：Bearer <用户ID>，例如 Bearer 1；前缀固定，只需填写 ID，缺失或非法返回 401。',
    body: '请求体（JSON）',
    execute: '发送请求',
    executing: '请求中…',
    response: '响应',
    noResponse: '尚未发送请求',
    invalidJson: '请求体不是合法 JSON',
    viewCode: '查看代码',
    otherGroup: '其他',
    endpointCount: (n: number) => `${n} 个接口`,
    tableCount: (n: number) => `${n} 张表`,
    emptyTable: '暂无数据',
  },
  en: {
    title: 'API Debug',
    mockMode: 'Mock data',
    reset: 'Reset',
    resetDone: 'Reset successful',
    mcpTag: 'MCP',
    mcpToolHint: 'Exposed as an MCP tool',
    pkTag: 'PK',
    pkHint: 'Primary key',
    authTag: 'Auth',
    authHint: 'Authentication required: use Bearer <user-id> in the Authorization header',
    pathParams: 'Path parameters',
    queryParams: 'Query parameters',
    headerParams: 'Headers',
    authHeaderHint: 'Format: Bearer <user-id>, e.g. Bearer 1; the prefix is fixed, enter only the id. Missing/invalid value returns 401.',
    body: 'Request body (JSON)',
    execute: 'Execute',
    executing: 'Sending…',
    response: 'Response',
    noResponse: 'No request sent yet',
    invalidJson: 'Request body is not valid JSON',
    viewCode: 'View code',
    otherGroup: 'Other',
    endpointCount: (n: number) => `${n} endpoints`,
    tableCount: (n: number) => `${n} tables`,
    emptyTable: 'No rows',
  },
};
```

#### `website/components/debugPanel/schema.ts`

- 状态：新增，改动 +131 / -0

```typescript
import { METHODS } from './constants';
import type { FormState, Operation, Param, RequestBody, Spec } from './types';

function resolveSchema(
  schema: Record<string, unknown> | undefined,
  schemas: Record<string, Record<string, unknown>>,
  depth = 0,
): Record<string, unknown> | undefined {
  if (!schema || depth > 5) return undefined;
  if (typeof schema.$ref === 'string') {
    const name = schema.$ref.split('/').pop() ?? '';
    return resolveSchema(schemas[name], schemas, depth + 1);
  }
  return schema;
}

function exampleFromSchema(
  schema: Record<string, unknown> | undefined,
  schemas: Record<string, Record<string, unknown>>,
  depth = 0,
): unknown {
  const s = resolveSchema(schema, schemas, depth);
  if (!s || depth > 5) return undefined;
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (Array.isArray(s.anyOf) && s.anyOf.length > 0) {
    return exampleFromSchema(s.anyOf[0] as Record<string, unknown>, schemas, depth + 1);
  }
  if (Array.isArray(s.oneOf) && s.oneOf.length > 0) {
    return exampleFromSchema(s.oneOf[0] as Record<string, unknown>, schemas, depth + 1);
  }
  if (s.type === 'object' || s.properties) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries((s.properties ?? {}) as Record<string, unknown>)) {
      out[key] = exampleFromSchema(value as Record<string, unknown>, schemas, depth + 1);
    }
    return out;
  }
  if (s.type === 'array') {
    return [exampleFromSchema(s.items as Record<string, unknown>, schemas, depth + 1)];
  }
  switch (s.type) {
    case 'integer':
      return 1;
    case 'number':
      return 1.0;
    case 'boolean':
      return true;
    case 'string':
      return Array.isArray(s.enum) ? s.enum[0] : 'string';
    default:
      return undefined;
  }
}

function paramDefaultValue(p: Param): string {
  const schemaExamples = p.schema?.examples as
    | Record<string, { value?: unknown }>
    | undefined;
  const example =
    p.example ??
    p.schema?.example ??
    p.schema?.default ??
    (p.examples ? Object.values(p.examples)[0]?.value : undefined) ??
    (schemaExamples ? Object.values(schemaExamples)[0]?.value : undefined);
  if (example !== undefined) return String(example);
  // Header 参数默认留空，便于演示鉴权缺失/非法场景
  if (p.in === 'header') return '';
  const type = p.schema?.type;
  if (type === 'integer' || type === 'number') return '1';
  if (type === 'boolean') return 'true';
  return 'string';
}

function bodySchema(op: Operation): Record<string, unknown> | undefined {
  const content = op.requestBody?.content ?? {};
  const json = content['application/json'] ?? Object.values(content)[0];
  return json?.schema as Record<string, unknown> | undefined;
}

export function extractOperations(spec: Spec): Operation[] {
  const ops: Operation[] = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      const raw = item[method] as Record<string, unknown> | undefined;
      if (!raw) continue;
      const description = ((raw.description as string | undefined) ?? '').trim();
      const summary = (raw.summary as string) || (raw.operationId as string) || path;
      const tags = Array.isArray(raw.tags) ? (raw.tags as string[]) : [];
      ops.push({
        method,
        path,
        summary,
        description,
        // 优先使用 Python docstring 生成的首行 description，缺失时回退到 summary
        purpose: description.split('\n')[0].trim() || summary,
        tags,
        parameters: ((raw.parameters as Param[] | undefined) ?? []).filter(
          (p) => p.in === 'path' || p.in === 'query' || p.in === 'header',
        ),
        requestBody: raw.requestBody as RequestBody | undefined,
      });
    }
  }
  return ops;
}

export function buildForms(data: Spec): Record<string, FormState> {
  const schemas = data.components?.schemas ?? {};
  const nextForms: Record<string, FormState> = {};
  for (const op of extractOperations(data)) {
    const params: Record<string, string> = {};
    for (const p of op.parameters) params[p.name] = paramDefaultValue(p);
    let body = '';
    const schema = bodySchema(op);
    if (schema) {
      const example = exampleFromSchema(schema, schemas);
      if (example !== undefined) body = JSON.stringify(example, null, 2);
    }
    nextForms[`${op.method} ${op.path}`] = {
      params,
      body,
      loading: false,
      status: null,
      statusText: '',
      response: '',
      error: null,
    };
  }
  return nextForms;
}
```

#### `website/components/debugPanel/types.ts`

- 状态：新增，改动 +41 / -0

```typescript
export type Lang = 'zh' | 'en';
export type AppKey = string;

export type Param = {
  name: string;
  in: 'path' | 'query' | 'header';
  required?: boolean;
  schema?: Record<string, unknown>;
  example?: unknown;
  examples?: Record<string, { value?: unknown }>;
};

export type RequestBody = {
  content?: Record<string, { schema?: Record<string, unknown> }>;
};

export type Operation = {
  method: string;
  path: string;
  summary: string;
  description: string;
  purpose: string;
  tags: string[];
  parameters: Param[];
  requestBody?: RequestBody;
};

export type Spec = {
  paths?: Record<string, Record<string, Record<string, unknown>>>;
  components?: { schemas?: Record<string, Record<string, unknown>> };
};

export type FormState = {
  params: Record<string, string>;
  body: string;
  loading: boolean;
  status: number | null;
  statusText: string;
  response: string;
  error: string | null;
};
```

#### `website/components/exampleMock/app1Misc.ts`

- 状态：新增，改动 +33 / -0

```typescript
import { baseResp } from './http';
import type { MockHandler } from './types';

export const app1MiscHandlers: Record<string, MockHandler> = {
  'app1 get /bare': ({ params }) => baseResp({ q: params.q ?? '' }),

  'app1 get /mcp1/get': ({ params }) => baseResp({ name: params.name ?? '' }),

  'app1 get /cbv': () => baseResp('cbv_get'),

  'app1 get /cbv/multi': () => baseResp('multi_method'),

  'app1 post /cbv/multi': () => baseResp('multi_method'),

  'app1 head /cbv/head': () => ({ status: 200, statusText: 'OK', body: '' }),

  'app1 patch /cbv/patch': () => baseResp('patch'),

  'app1 options /cbv/options': () => baseResp('options'),

  'app1 trace /cbv/trace': () => baseResp('trace'),

  'app1 post /cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7': () =>
    baseResp('cbv_prefix_post'),

  'app1 put /fbv': () => baseResp('fbv_put'),

  'app1 get /middleware/local': () => baseResp('ok'),

  'app1 get /middleware/scoped/local': () => baseResp('scoped ok'),

  'app1 get /hello': () => baseResp('world from subapp1'),
};
```

#### `website/components/exampleMock/app2.ts`

- 状态：新增，改动 +16 / -0

```typescript
import { baseResp } from './http';
import type { MockHandler } from './types';

export const app2Handlers: Record<string, MockHandler> = {
  'app2 get /hello': () => baseResp('world from subapp2'),

  'app2 get /user/{user_id}': ({ params, lang }) =>
    baseResp({
      id: params.user_id ?? '',
      name: lang === 'en' ? 'Zhang San' : '张三',
      gender: lang === 'en' ? 'male' : '男',
      position: params.position ?? '',
      department: lang === 'en' ? 'Platform R&D' : '平台研发',
      level: 1,
    }),
};
```

#### `website/components/exampleMock/dependency.ts`

- 状态：新增，改动 +22 / -0

```typescript
import { baseResp, notFound } from './http';
import type { MockHandler, MockLang } from './types';

const ITEMS: Record<MockLang, Record<number, string>> = {
  zh: { 1: '苹果', 2: '香蕉' },
  en: { 1: 'Apple', 2: 'Banana' },
};

export const dependencyHandlers: Record<string, MockHandler> = {
  'app1 get /di/greet': ({ params, lang }) => {
    const name = params.name ?? '';
    return baseResp(
      lang === 'en' ? `hello, ${name}` : `hello, ${name} / 你好，${name} / hello/你好`,
    );
  },

  'app1 get /items/{item_id}': ({ params, lang }) => {
    const itemId = Number(params.item_id);
    const name = ITEMS[lang][itemId];
    return name ? baseResp(name) : notFound('Item Not Found');
  },
};
```

#### `website/components/exampleMock/http.ts`

- 状态：新增，改动 +60 / -0

```typescript
import type { MockLang, MockResponse, ValidationIssue } from './types';

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

export function respond(status: number, data: unknown): MockResponse {
  return {
    status,
    statusText: STATUS_TEXT[status] ?? 'OK',
    body: JSON.stringify(data, null, 2),
  };
}

export function validationFailure(issues: ValidationIssue[]): MockResponse {
  return respond(422, { detail: issues });
}

export function notFound(detail = 'Not Found'): MockResponse {
  return respond(404, { detail });
}

export function baseResp(data: unknown): MockResponse {
  return respond(200, { code: 200, msg: '请求成功', data });
}

// 英文页面把通用成功提示本地化，其余字段保持与后端一致
export function localizeResponse(response: MockResponse, lang: MockLang): MockResponse {
  if (lang !== 'en' || !response.body) return response;
  try {
    const data: unknown = JSON.parse(response.body);
    if (
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as Record<string, unknown>).msg === '请求成功'
    ) {
      return {
        ...response,
        body: JSON.stringify(
          { ...(data as Record<string, unknown>), msg: 'success' },
          null,
          2,
        ),
      };
    }
  } catch {
    // 非 JSON 响应原样返回
  }
  return response;
}
```

#### `website/components/exampleMock/index.ts`

- 状态：新增，改动 +42 / -0

```typescript
// 示例项目 tests/src/test_project 的本地模拟：调试面板不连接真实后端，
// 这里按示例项目的控制器、校验规则与内存/数据库状态逐接口还原响应。

import { app1MiscHandlers } from './app1Misc';
import { app2Handlers } from './app2';
import { dependencyHandlers } from './dependency';
import { localizeResponse, respond } from './http';
import { mcpHandlers } from './mcp';
import type {
  MockContext,
  MockHandler,
  MockLang,
  MockResponse,
  MockState,
} from './types';
import { userHandlers } from './user';

export type { MockResponse, MockState } from './types';
export { createInitialMockState } from './state';

const ROUTES: Record<string, MockHandler> = {
  ...userHandlers,
  ...dependencyHandlers,
  ...app1MiscHandlers,
  ...app2Handlers,
  ...mcpHandlers,
};

export function mockRequest(
  appKey: 'app1' | 'app2',
  method: string,
  path: string,
  params: Record<string, string>,
  bodyText: string,
  state: MockState,
  lang: MockLang = 'zh',
): MockResponse {
  const handler = ROUTES[`${appKey} ${method} ${path}`];
  if (!handler) return respond(404, { detail: 'Not Found' });
  const ctx: MockContext = { params, bodyText, state, lang };
  return localizeResponse(handler(ctx), lang);
}
```

#### `website/components/exampleMock/mcp.ts`

- 状态：新增，改动 +22 / -0

```typescript
import { baseResp } from './http';
import type { MockHandler } from './types';

export const mcpHandlers: Record<string, MockHandler> = {
  'app1 get /mcp/greet': ({ params }) => baseResp(`hello ${params.name ?? ''}`),

  'app1 get /mcp/echo/{text}': ({ params }) => baseResp({ text: params.text ?? '' }),

  'app1 get /mcp-bare': ({ params }) => baseResp({ q: params.q ?? '' }),

  'app1 get /mcp-fbv/get': () => baseResp('mcp_fbv_get'),

  'app2 get /mcp/user/{user_id}': ({ params, lang }) =>
    baseResp({
      id: params.user_id ?? '',
      name: lang === 'en' ? 'Zhang San' : '张三',
      gender: lang === 'en' ? 'male' : '男',
      position: params.position ?? '',
      department: lang === 'en' ? 'Platform R&D' : '平台研发',
      level: 1,
    }),
};
```

#### `website/components/exampleMock/order.ts`

- 状态：新增，改动 +447 / -0

```typescript
import { baseResp, localizeResponse, respond, validationFailure } from './http';
import type { MockLang, MockResponse, ValidationIssue } from './types';

type OrderUser = { id: number; name: string; phone: string };
type OrderDish = { id: number; name: string; price: number; stock: number };
type OrderItem = {
  id: number;
  user_id: number;
  dish_id: number;
  quantity: number;
  status: 'created' | 'cancelled';
};

export type OrderMockState = {
  users: OrderUser[];
  dishes: OrderDish[];
  orders: OrderItem[];
  nextUserId: number;
  nextDishId: number;
  nextOrderId: number;
};

export function createInitialOrderMockState(lang: MockLang = 'zh'): OrderMockState {
  const en = lang === 'en';
  return {
    users: [{ id: 1, name: en ? 'Zhang San' : '张三', phone: '13800000000' }],
    dishes: [
      { id: 1, name: en ? 'Kung Pao Chicken' : '宫保鸡丁', price: 28, stock: 10 },
      { id: 2, name: en ? 'Fish-flavored Pork' : '鱼香肉丝', price: 26, stock: 8 },
    ],
    orders: [],
    nextUserId: 2,
    nextDishId: 3,
    nextOrderId: 1,
  };
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: MockResponse };

function parseObjectBody(bodyText: string): ParseResult<Record<string, unknown>> {
  if (!bodyText.trim()) {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['body'], msg: 'Field required', input: null },
      ]),
    };
  }
  const value: unknown = JSON.parse(bodyText);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'model_attributes_type',
          loc: ['body'],
          msg: 'Input should be a valid dictionary or object to extract fields from',
          input: value,
        },
      ]),
    };
  }
  return { ok: true, data: value as Record<string, unknown> };
}

function validateString(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  maxLength?: number,
): string | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value !== 'string') {
    issues.push({
      type: 'string_type',
      loc: ['body', field],
      msg: 'Input should be a valid string',
      input: value,
    });
    return undefined;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    issues.push({
      type: 'string_too_long',
      loc: ['body', field],
      msg: `String should have at most ${maxLength} characters`,
      input: value,
      ctx: { max_length: maxLength },
    });
    return undefined;
  }
  return value;
}

function validateInt(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  bound?: { gt?: number; ge?: number },
): number | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  let num: number | undefined;
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      issues.push({
        type: 'int_from_float',
        loc: ['body', field],
        msg: 'Input should be a valid integer, got a number with a fractional part',
        input: value,
      });
      return undefined;
    }
    num = value;
  } else if (typeof value === 'boolean') {
    num = value ? 1 : 0;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      num = Number(trimmed);
    } else {
      issues.push({
        type: 'int_parsing',
        loc: ['body', field],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: value,
      });
      return undefined;
    }
  } else {
    issues.push({
      type: 'int_type',
      loc: ['body', field],
      msg: 'Input should be a valid integer',
      input: value,
    });
    return undefined;
  }
  if (bound?.gt !== undefined && !(num > bound.gt)) {
    issues.push({
      type: 'greater_than',
      loc: ['body', field],
      msg: `Input should be greater than ${bound.gt}`,
      input: value,
      ctx: { gt: bound.gt },
    });
    return undefined;
  }
  if (bound?.ge !== undefined && !(num >= bound.ge)) {
    issues.push({
      type: 'greater_than_equal',
      loc: ['body', field],
      msg: `Input should be greater than or equal to ${bound.ge}`,
      input: value,
      ctx: { ge: bound.ge },
    });
    return undefined;
  }
  return num;
}

function parseUserCreate(bodyText: string): ParseResult<{ name: string; phone: string }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 20);
  const phone = validateString(body, 'phone', issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { name: name as string, phone: phone as string } };
}

function parseDishCreate(
  bodyText: string,
): ParseResult<{ name: string; price: number; stock: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 50);
  const price = validateInt(body, 'price', issues, { gt: 0 });
  const stock = validateInt(body, 'stock', issues, { ge: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: { name: name as string, price: price as number, stock: stock as number },
  };
}

function parseOrderCreate(
  bodyText: string,
): ParseResult<{ user_id: number; dish_id: number; quantity: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const userId = validateInt(body, 'user_id', issues);
  const dishId = validateInt(body, 'dish_id', issues);
  const quantity = validateInt(body, 'quantity', issues, { gt: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: {
      user_id: userId as number,
      dish_id: dishId as number,
      quantity: quantity as number,
    },
  };
}

function parsePathInt(
  params: Record<string, string>,
  name: string,
): { ok: true; value: number } | { ok: false; response: MockResponse } {
  const raw = params[name] ?? '';
  const trimmed = raw.trim();
  if (/^[+-]?\d+$/.test(trimmed)) {
    return { ok: true, value: Number(trimmed) };
  }
  return {
    ok: false,
    response: validationFailure([
      {
        type: 'int_parsing',
        loc: ['path', name],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: raw,
      },
    ]),
  };
}

function parseQueryInt(
  params: Record<string, string>,
  name: string,
  fallback: number,
  bound?: { ge?: number; le?: number },
): { ok: true; value: number } | { ok: false; response: MockResponse } {
  const raw = name in params ? params[name] : String(fallback);
  const trimmed = raw.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'int_parsing',
          loc: ['query', name],
          msg: 'Input should be a valid integer, unable to parse string as an integer',
          input: raw,
        },
      ]),
    };
  }
  const num = Number(trimmed);
  if (bound?.ge !== undefined && num < bound.ge) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'greater_than_equal',
          loc: ['query', name],
          msg: `Input should be greater than or equal to ${bound.ge}`,
          input: raw,
          ctx: { ge: bound.ge },
        },
      ]),
    };
  }
  if (bound?.le !== undefined && num > bound.le) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'less_than_equal',
          loc: ['query', name],
          msg: `Input should be less than or equal to ${bound.le}`,
          input: raw,
          ctx: { le: bound.le },
        },
      ]),
    };
  }
  return { ok: true, value: num };
}

function parsePage(
  params: Record<string, string>,
): { ok: true; offset: number; limit: number } | { ok: false; response: MockResponse } {
  const page = parseQueryInt(params, 'page', 1, { ge: 1 });
  if (!page.ok) return page;
  const pageSize = parseQueryInt(params, 'page_size', 10, { ge: 1, le: 100 });
  if (!pageSize.ok) return pageSize;
  return {
    ok: true,
    offset: (page.value - 1) * pageSize.value,
    limit: pageSize.value,
  };
}

function notFound(detail: string): MockResponse {
  return respond(404, { detail });
}

type Ctx = {
  params: Record<string, string>;
  bodyText: string;
  state: OrderMockState;
  headers: Record<string, string>;
};
type Handler = (ctx: Ctx) => MockResponse;

function requireAuth(headers: Record<string, string>): number | MockResponse {
  // HTTP 头大小写不敏感；Authorization: Bearer <user-id>
  const raw = headers['Authorization'] ?? headers['authorization'] ?? '';
  if (!raw.startsWith('Bearer ')) {
    return respond(401, {
      detail: 'Missing or invalid Authorization header',
    });
  }
  const token = raw.slice('Bearer '.length).trim();
  const userId = Number(token);
  if (!/^\d+$/.test(token) || userId <= 0) {
    return respond(401, { detail: 'Invalid token' });
  }
  return userId;
}

const ROUTES: Record<string, Handler> = {
  'get /users/all': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.users.slice(page.offset, page.offset + page.limit).map((u) => ({ ...u })),
    );
  },

  'get /users/{user_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'user_id');
    if (!id.ok) return id.response;
    const user = state.users.find((u) => u.id === id.value);
    return user ? baseResp({ ...user }) : notFound('User Not Found');
  },

  'post /users': ({ bodyText, state }) => {
    const parsed = parseUserCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    state.users.push({ id: state.nextUserId++, ...parsed.data });
    return baseResp(1);
  },

  'get /menu/dishes': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.dishes.slice(page.offset, page.offset + page.limit).map((d) => ({ ...d })),
    );
  },

  'get /menu/dishes/{dish_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'dish_id');
    if (!id.ok) return id.response;
    const dish = state.dishes.find((d) => d.id === id.value);
    return dish ? baseResp({ ...dish }) : notFound('Dish Not Found');
  },

  'post /menu/dishes': ({ bodyText, state }) => {
    const parsed = parseDishCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    state.dishes.push({ id: state.nextDishId++, ...parsed.data });
    return baseResp(1);
  },

  'get /orders/all': ({ params, state }) => {
    const page = parsePage(params);
    if (!page.ok) return page.response;
    return baseResp(
      state.orders.slice(page.offset, page.offset + page.limit).map((o) => ({ ...o })),
    );
  },

  'get /orders/{order_id}': ({ params, state }) => {
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    return order ? baseResp({ ...order }) : notFound('Order Not Found');
  },

  'post /orders': ({ bodyText, state, headers }) => {
    const auth = requireAuth(headers);
    if (typeof auth !== 'number') return auth;
    const parsed = parseOrderCreate(bodyText);
    if (!parsed.ok) return parsed.response;
    const { user_id, dish_id, quantity } = parsed.data;
    if (user_id !== auth) return respond(403, { detail: 'Forbidden' });
    if (!state.users.some((u) => u.id === user_id)) return notFound('User Not Found');
    const dish = state.dishes.find((d) => d.id === dish_id);
    if (!dish) return notFound('Dish Not Found');
    if (dish.stock < quantity) return respond(400, { detail: 'Out of stock' });
    state.orders.push({
      id: state.nextOrderId++,
      user_id,
      dish_id,
      quantity,
      status: 'created',
    });
    dish.stock -= quantity;
    return baseResp(1);
  },

  'post /orders/{order_id}/cancel': ({ params, state, headers }) => {
    const auth = requireAuth(headers);
    if (typeof auth !== 'number') return auth;
    const id = parsePathInt(params, 'order_id');
    if (!id.ok) return id.response;
    const order = state.orders.find((o) => o.id === id.value);
    if (!order) return notFound('Order Not Found');
    if (order.user_id !== auth) return respond(403, { detail: 'Forbidden' });
    if (order.status !== 'created') {
      return respond(400, { detail: 'Order Already Cancelled' });
    }
    order.status = 'cancelled';
    const dish = state.dishes.find((d) => d.id === order.dish_id);
    if (dish) dish.stock += order.quantity;
    return baseResp({ ...order });
  },
};

export function orderMockRequest(
  method: string,
  path: string,
  params: Record<string, string>,
  bodyText: string,
  state: OrderMockState,
  headers: Record<string, string> = {},
  lang: MockLang = 'zh',
): MockResponse {
  const handler = ROUTES[`${method} ${path}`];
  if (!handler) return respond(404, { detail: 'Not Found' });
  return localizeResponse(handler({ params, bodyText, state, headers }), lang);
}
```

#### `website/components/exampleMock/state.ts`

- 状态：新增，改动 +16 / -0

```typescript
import type { MockState } from './types';

/** 示例项目启动时的初始数据：四本 Bean 注入的名著，用户表为空 */
export function createInitialMockState(): MockState {
  return {
    books: [
      { name: '三国演义', author: '罗贯中', price: 100, id: 1 },
      { name: '水浒传', author: '施耐庵', price: 110, id: 2 },
      { name: '红楼梦', author: '曹雪芹', price: 120, id: 3 },
      { name: '西游记', author: '吴承恩', price: 130, id: 4 },
    ],
    nextBookId: 5,
    users: [],
    nextUserId: 1,
  };
}
```

#### `website/components/exampleMock/types.ts`

- 状态：新增，改动 +37 / -0

```typescript
export type MockResponse = {
  status: number;
  statusText: string;
  body: string;
};

export type MockBook = { name: string; author: string; price: number; id: number };
export type MockUser = { id: number; name: string; age: number };

export type MockState = {
  books: MockBook[];
  nextBookId: number;
  users: MockUser[];
  nextUserId: number;
};

export type MockLang = 'zh' | 'en';

export type MockContext = {
  params: Record<string, string>;
  bodyText: string;
  state: MockState;
  lang: MockLang;
};

export type MockHandler = (ctx: MockContext) => MockResponse;

export type ValidationIssue = {
  type: string;
  loc: (string | number)[];
  msg: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
};

export type BookDTO = { name: string; author: string; price: number };
export type UserDTO = { id: number; name: string; age: number };
```

#### `website/components/exampleMock/user.ts`

- 状态：新增，改动 +48 / -0

```typescript
import { baseResp } from './http';
import type { MockHandler } from './types';
import { parseUserDTO } from './validation';

export const userHandlers: Record<string, MockHandler> = {
  'app1 get /user/all': ({ state }) => baseResp(state.users.map((u) => ({ ...u }))),

  'app1 get /user/cnt': ({ state }) => baseResp(state.users.length),

  'app1 get /user': ({ params, state }) => {
    const name = params.name ?? '';
    return baseResp(state.users.filter((u) => u.name === name).map((u) => ({ ...u })));
  },

  'app1 post /user': ({ bodyText, state }) => {
    const parsed = parseUserDTO(bodyText);
    if (!parsed.ok) return parsed.response;
    // 原生 SQL 只写入 name/age，id 由 SQLite 自增生成，DTO 中的 id 不参与插入
    state.users.push({ id: state.nextUserId++, name: parsed.data.name, age: parsed.data.age });
    return baseResp(1);
  },

  'app1 put /user': ({ bodyText, state }) => {
    const parsed = parseUserDTO(bodyText);
    if (!parsed.ok) return parsed.response;
    let cnt = 0;
    for (const user of state.users) {
      if (user.name === parsed.data.name) {
        user.age = parsed.data.age;
        cnt += 1;
      }
    }
    return baseResp(cnt);
  },

  'app1 delete /user/all': ({ state }) => {
    const cnt = state.users.length;
    state.users = [];
    return baseResp(cnt);
  },

  'app1 delete /user': ({ params, state }) => {
    const name = params.name ?? '';
    const before = state.users.length;
    state.users = state.users.filter((u) => u.name !== name);
    return baseResp(before - state.users.length);
  },
};
```

#### `website/components/exampleMock/validation.ts`

- 状态：新增，改动 +193 / -0

```typescript
import { validationFailure } from './http';
import type { BookDTO, MockResponse, UserDTO, ValidationIssue } from './types';

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: MockResponse };

function parseObjectBody(bodyText: string): ParseResult<Record<string, unknown>> {
  if (!bodyText.trim()) {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['body'], msg: 'Field required', input: null },
      ]),
    };
  }
  const value: unknown = JSON.parse(bodyText);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'model_attributes_type',
          loc: ['body'],
          msg: 'Input should be a valid dictionary or object to extract fields from',
          input: value,
        },
      ]),
    };
  }
  return { ok: true, data: value as Record<string, unknown> };
}

function validateString(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  maxLength?: number,
): string | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value !== 'string') {
    issues.push({
      type: 'string_type',
      loc: ['body', field],
      msg: 'Input should be a valid string',
      input: value,
    });
    return undefined;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    issues.push({
      type: 'string_too_long',
      loc: ['body', field],
      msg: `String should have at most ${maxLength} characters`,
      input: value,
      ctx: { max_length: maxLength },
    });
    return undefined;
  }
  return value;
}

function validateInt(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
): number | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      issues.push({
        type: 'int_from_float',
        loc: ['body', field],
        msg: 'Input should be a valid integer, got a number with a fractional part',
        input: value,
      });
      return undefined;
    }
    return value;
  }
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) return Number(trimmed);
    issues.push({
      type: 'int_parsing',
      loc: ['body', field],
      msg: 'Input should be a valid integer, unable to parse string as an integer',
      input: value,
    });
    return undefined;
  }
  issues.push({
    type: 'int_type',
    loc: ['body', field],
    msg: 'Input should be a valid integer',
    input: value,
  });
  return undefined;
}

function validatePrice(
  body: Record<string, unknown>,
  issues: ValidationIssue[],
): number | undefined {
  if (!('price' in body)) {
    issues.push({ type: 'missing', loc: ['body', 'price'], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body.price;
  let num: number | undefined;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'boolean') {
    num = value ? 1 : 0;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      num = Number(trimmed);
    } else if (trimmed !== '' && Number.isFinite(Number(trimmed))) {
      num = Number(trimmed);
    } else {
      issues.push({
        type: 'int_parsing',
        loc: ['body', 'price', 'int'],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: value,
      });
      issues.push({
        type: 'float_parsing',
        loc: ['body', 'price', 'float'],
        msg: 'Input should be a valid number, unable to parse string as a number',
        input: value,
      });
      return undefined;
    }
  } else {
    issues.push({
      type: 'int_type',
      loc: ['body', 'price', 'int'],
      msg: 'Input should be a valid integer',
      input: value,
    });
    issues.push({
      type: 'float_type',
      loc: ['body', 'price', 'float'],
      msg: 'Input should be a valid number',
      input: value,
    });
    return undefined;
  }
  if (!(num > 0)) {
    issues.push({
      type: 'greater_than',
      loc: ['body', 'price'],
      msg: 'Input should be greater than 0',
      input: value,
      ctx: { gt: 0 },
    });
    return undefined;
  }
  return num;
}

export function parseBookDTO(bodyText: string): ParseResult<BookDTO> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 10);
  const author = validateString(body, 'author', issues);
  const price = validatePrice(body, issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { name: name as string, author: author as string, price: price as number } };
}

export function parseUserDTO(bodyText: string): ParseResult<UserDTO> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const id = validateInt(body, 'id', issues);
  const name = validateString(body, 'name', issues);
  const age = validateInt(body, 'age', issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { id: id as number, name: name as string, age: age as number } };
}
```

#### `website/components/exampleProjects.ts`

- 状态：新增，改动 +312 / -0

```typescript
import featureData from '../examples/feature/files.json';
import featureEndpointMap from '../examples/feature/endpoint_map.json';
import app1SpecJson from '../examples/feature/openapi/app1.json';
import app2SpecJson from '../examples/feature/openapi/app2.json';
import orderData from '../examples/order/files.json';
import orderEndpointMap from '../examples/order/endpoint_map.json';
import orderSpecJson from '../examples/order/openapi/order.json';
import subappData from '../examples/subapp/files.json';
import tortoiseData from '../examples/tortoise/files.json';
import type { Lang, Spec } from './debugPanel/types';
import {
  createInitialMockState,
  mockRequest as featureMockRequest,
  type MockResponse,
  type MockState,
} from './exampleMock';
import {
  createInitialOrderMockState,
  orderMockRequest,
  type OrderMockState,
} from './exampleMock/order';

export type ExampleProjectId = 'feature' | 'order' | 'subapp' | 'tortoise';

export type DebugApp = {
  key: string;
  label: string;
  spec: Spec;
};

export type TableColumn = {
  key: string;
  title: string;
  // 主键列：表头展示 PK 徽标
  primaryKey?: boolean;
};

export type TableConfig = {
  // 物理表名（Tortoise Meta.table）
  name: string;
  columns: TableColumn[];
  // 从当前 mock 状态实时读取行
  getRows: (state: unknown) => Record<string, unknown>[];
};

export type DebugEnLabels = {
  // 中文分组名 -> 英文分组名
  tags?: Record<string, string>;
  // "METHOD /path" -> 英文接口描述
  purposes?: Record<string, string>;
};

export type DebugConfig = {
  apps: DebugApp[];
  // 分组固定顺序（按文档教程章节）；未列出的 tag 按出现顺序排在后面
  tagOrder?: string[];
  // 按应用归属的数据库表（仅该 app 展示）
  tablesByApp?: Record<string, TableConfig[]>;
  // 英文页面的分组名与接口描述映射（按 app 区分）
  en?: Record<string, DebugEnLabels>;
  mcpToolKeys: Record<string, Set<string>>;
  createInitialState: (lang?: Lang) => unknown;
  mockRequest: (
    appKey: string,
    method: string,
    path: string,
    params: Record<string, string>,
    bodyText: string,
    state: unknown,
    headers?: Record<string, string>,
    lang?: Lang,
  ) => MockResponse;
};

export type EndpointLocation = {
  file: string;
  startLine: number;
  endLine: number;
};

export type ExampleProjectConfig = {
  id: ExampleProjectId;
  srcDir: string;
  files: { path: string; content: string }[];
  endpointMap: Record<string, Record<string, EndpointLocation>>;
  // 纯代码浏览项目（如子应用最小示例）可不提供调试面板配置
  debug?: DebugConfig;
};

export const EXAMPLE_PROJECTS: Record<ExampleProjectId, ExampleProjectConfig> = {
  feature: {
    id: 'feature',
    srcDir: 'tests',
    files: featureData.files as { path: string; content: string }[],
    endpointMap: featureEndpointMap as Record<
      string,
      Record<string, EndpointLocation>
    >,
    debug: {
      apps: [
        {
          key: 'app1',
          label: 'app1',
          spec: app1SpecJson as unknown as Spec,
        },
        {
          key: 'app2',
          label: 'app2',
          spec: app2SpecJson as unknown as Spec,
        },
      ],
      tagOrder: [
        '路由与视图',
        '依赖注入',
        '公共依赖',
        '中间件',
        '子应用',
        'MCP',
        'Tortoise',
      ],
      tablesByApp: {
        app1: [
          {
            name: 'user',
            columns: [
              { key: 'id', title: 'id', primaryKey: true },
              { key: 'name', title: 'name' },
              { key: 'age', title: 'age' },
            ],
            getRows: (state) =>
              (state as MockState).users.map((u) => ({ ...u })),
          },
        ],
      },
      en: {
        app1: {
          tags: {
            '路由与视图': 'Routing & Views',
            '依赖注入': 'Dependency Injection',
            '公共依赖': 'Common Dependencies',
            '中间件': 'Middleware',
            '子应用': 'Sub-app',
            MCP: 'MCP',
            Tortoise: 'Tortoise',
          },
          purposes: {
            'GET /cbv': 'CBV basic GET endpoint',
            'GET /cbv/multi': 'Multi-method route endpoint',
            'POST /cbv/multi': 'Multi-method route endpoint',
            'HEAD /cbv/head': 'HEAD endpoint (no response body)',
            'PATCH /cbv/patch': 'PATCH endpoint',
            'OPTIONS /cbv/options': 'OPTIONS endpoint',
            'TRACE /cbv/trace': 'TRACE endpoint',
            'POST /cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7':
              'Nested prefix endpoint',
            'GET /bare': 'Top-level FBV endpoint',
            'PUT /fbv': 'Chained FBV endpoint',
            'GET /mcp1/get': 'Chained controller GET endpoint',
            'GET /di/greet': 'Named and collection dependency injection example',
            'GET /items/{item_id}':
              'Validates the path param with use_dep and returns the item name',
            'GET /middleware/local': 'HTTP middleware endpoint',
            'GET /middleware/scoped/local': 'Prefix-scoped middleware endpoint',
            'GET /hello': 'app1 sub-app endpoint',
            'GET /mcp/greet': 'MCP greeting endpoint',
            'GET /mcp/echo/{text}': 'MCP echo endpoint',
            'GET /mcp-bare': 'MCP top-level FBV endpoint',
            'GET /mcp-fbv/get': 'MCP chained FBV endpoint',
            'GET /user/all': 'List all users',
            'DELETE /user/all': 'Clear all users',
            'GET /user/cnt': 'Count users',
            'GET /user': 'Find users by name',
            'POST /user': 'Create a user',
            'PUT /user': 'Update user age',
            'DELETE /user': 'Delete user by name',
          },
        },
        app2: {
          tags: {
            '子应用': 'Sub-app',
            MCP: 'MCP',
          },
          purposes: {
            'GET /hello': 'app2 sub-app endpoint',
            'GET /user/{user_id}': 'Get user info',
            'GET /mcp/user/{user_id}': 'MCP get user info',
          },
        },
      },
      mcpToolKeys: {
        app1: new Set([
          'GET /mcp/greet',
          'GET /mcp/echo/{text}',
          'GET /mcp-bare',
          'GET /mcp-fbv/get',
        ]),
        app2: new Set(['GET /mcp/user/{user_id}']),
      },
      createInitialState: () => createInitialMockState(),
      mockRequest: (appKey, method, path, params, bodyText, state, _headers, lang) =>
        featureMockRequest(
          appKey as 'app1' | 'app2',
          method,
          path,
          params,
          bodyText,
          state as MockState,
          lang,
        ),
    },
  },
  order: {
    id: 'order',
    srcDir: 'tests',
    files: orderData.files as { path: string; content: string }[],
    endpointMap: orderEndpointMap as Record<
      string,
      Record<string, EndpointLocation>
    >,
    debug: {
      apps: [
        {
          key: 'order',
          label: 'order',
          spec: orderSpecJson as unknown as Spec,
        },
      ],
      tablesByApp: {
        order: [
          {
            name: 'user',
            columns: [
              { key: 'id', title: 'id', primaryKey: true },
              { key: 'name', title: 'name' },
              { key: 'phone', title: 'phone' },
            ],
            getRows: (state) =>
              (state as OrderMockState).users.map((u) => ({ ...u })),
          },
          {
            name: 'dish',
            columns: [
              { key: 'id', title: 'id', primaryKey: true },
              { key: 'name', title: 'name' },
              { key: 'price', title: 'price' },
              { key: 'stock', title: 'stock' },
            ],
            getRows: (state) =>
              (state as OrderMockState).dishes.map((d) => ({ ...d })),
          },
          {
            name: 'order',
            columns: [
              { key: 'id', title: 'id', primaryKey: true },
              { key: 'user_id', title: 'user_id' },
              { key: 'dish_id', title: 'dish_id' },
              { key: 'quantity', title: 'quantity' },
              { key: 'status', title: 'status' },
            ],
            getRows: (state) =>
              (state as OrderMockState).orders.map((o) => ({ ...o })),
          },
        ],
      },
      en: {
        order: {
          tags: {
            '用户': 'Users',
            '菜品': 'Dishes',
            '订单': 'Orders',
          },
          purposes: {
            'GET /users/all': 'List all users',
            'GET /users/{user_id}': 'Get user details',
            'POST /users': 'Create a user',
            'GET /menu/dishes': 'List all dishes',
            'POST /menu/dishes': 'Create a dish',
            'GET /menu/dishes/{dish_id}': 'Get dish details',
            'GET /orders/all': 'List all orders',
            'GET /orders/{order_id}': 'Get order details',
            'POST /orders': 'Create an order',
            'POST /orders/{order_id}/cancel': 'Cancel order',
          },
        },
      },
      mcpToolKeys: { order: new Set() },
      createInitialState: (lang) => createInitialOrderMockState(lang),
      mockRequest: (_appKey, method, path, params, bodyText, state, headers, lang) =>
        orderMockRequest(
          method,
          path,
          params,
          bodyText,
          state as OrderMockState,
          headers,
          lang,
        ),
    },
  },
  subapp: {
    id: 'subapp',
    srcDir: 'tests/src/subapp_demo',
    files: subappData.files as { path: string; content: string }[],
    endpointMap: {},
  },
  tortoise: {
    id: 'tortoise',
    srcDir: 'tests/src/tortoise_demo',
    files: tortoiseData.files as { path: string; content: string }[],
    endpointMap: {},
  },
};
```

#### `website/examples/feature/endpoint_map.json`

- 状态：新增，改动 +156 / -0

```json
{
  "app1": {
    "GET /cbv": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 17,
      "endLine": 20
    },
    "GET /cbv/multi": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 22,
      "endLine": 25
    },
    "POST /cbv/multi": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 22,
      "endLine": 25
    },
    "HEAD /cbv/head": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 27,
      "endLine": 30
    },
    "PATCH /cbv/patch": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 32,
      "endLine": 35
    },
    "OPTIONS /cbv/options": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 37,
      "endLine": 40
    },
    "TRACE /cbv/trace": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 42,
      "endLine": 45
    },
    "POST /cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7": {
      "file": "src/test_project/app1/modules/routing/cbv.py",
      "startLine": 62,
      "endLine": 65
    },
    "GET /bare": {
      "file": "src/test_project/app1/modules/routing/fbv.py",
      "startLine": 6,
      "endLine": 9
    },
    "PUT /fbv": {
      "file": "src/test_project/app1/modules/routing/fbv.py",
      "startLine": 13,
      "endLine": 16
    },
    "GET /mcp1/get": {
      "file": "src/test_project/app1/modules/routing/fbv.py",
      "startLine": 19,
      "endLine": 22
    },
    "GET /di/greet": {
      "file": "src/test_project/app1/modules/di/controller.py",
      "startLine": 15,
      "endLine": 26
    },
    "GET /items/{item_id}": {
      "file": "src/test_project/app1/modules/common_dependency/controller.py",
      "startLine": 16,
      "endLine": 19
    },
    "GET /middleware/local": {
      "file": "src/test_project/app1/modules/middleware/controller.py",
      "startLine": 29,
      "endLine": 33
    },
    "GET /middleware/scoped/local": {
      "file": "src/test_project/app1/modules/middleware/controller.py",
      "startLine": 47,
      "endLine": 50
    },
    "GET /hello": {
      "file": "src/test_project/app1/modules/subapp/controller.py",
      "startLine": 7,
      "endLine": 10
    },
    "GET /mcp/greet": {
      "file": "src/test_project/app1/modules/mcp/controller.py",
      "startLine": 7,
      "endLine": 11
    },
    "GET /mcp/echo/{text}": {
      "file": "src/test_project/app1/modules/mcp/controller.py",
      "startLine": 15,
      "endLine": 19
    },
    "GET /mcp-bare": {
      "file": "src/test_project/app1/modules/mcp/fbv.py",
      "startLine": 6,
      "endLine": 10
    },
    "GET /mcp-fbv/get": {
      "file": "src/test_project/app1/modules/mcp/fbv.py",
      "startLine": 14,
      "endLine": 18
    },
    "GET /user/all": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 13,
      "endLine": 17
    },
    "GET /user/cnt": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 19,
      "endLine": 23
    },
    "GET /user": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 25,
      "endLine": 29
    },
    "POST /user": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 31,
      "endLine": 35
    },
    "PUT /user": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 37,
      "endLine": 41
    },
    "DELETE /user/all": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 43,
      "endLine": 47
    },
    "DELETE /user": {
      "file": "src/test_project/app1/modules/tortoise/controller.py",
      "startLine": 49,
      "endLine": 53
    }
  },
  "app2": {
    "GET /hello": {
      "file": "src/test_project/app2/demo/controller.py",
      "startLine": 7,
      "endLine": 10
    },
    "GET /user/{user_id}": {
      "file": "src/test_project/app2/main.py",
      "startLine": 17,
      "endLine": 22
    },
    "GET /mcp/user/{user_id}": {
      "file": "src/test_project/app2/mcp/tools.py",
      "startLine": 11,
      "endLine": 17
    }
  }
}
```

#### `website/examples/feature/files.json`

- 状态：新增，改动 +113 / -0

```json
{
  "name": "test_project",
  "files": [
    {
      "path": "main.py",
      "content": "import uvicorn\n\n\nif __name__ == '__main__':\n    uvicorn.run('src.test_project.app:app', reload=True)\n"
    },
    {
      "path": "src/test_project/app.py",
      "content": "from contextlib import asynccontextmanager\n\nfrom fastapi import FastAPI\nfrom src.test_project.app1.main import app as app1\nfrom src.test_project.app2.main import app as app2\nfrom src.test_project.event import lifespan\n\n\n@asynccontextmanager\nasync def root_lifespan(root_app: FastAPI):\n    # mount 不会执行子 app 的 lifespan，需在这里显式进入，否则子 app 中 FastMCP 的 task group 不会初始化\n    async with lifespan(root_app):\n        async with app1.router.lifespan_context(app1):\n            async with app2.router.lifespan_context(app2):\n                yield\n\n\n# 包装app\napp = FastAPI(lifespan=root_lifespan)\napp.mount('/app1', app1)\napp.mount('/app2', app2)\n"
    },
    {
      "path": "src/test_project/app1/config.py",
      "content": "from typing import Final\n\n\nclass TortoiseConfig:\n    db_url: Final[str] = 'sqlite://:memory:'\n    modules: Final[list[str]] = ['src.test_project.app1.modules.tortoise.model']\n"
    },
    {
      "path": "src/test_project/app1/main.py",
      "content": "from fastapi_boot.core import provide_app\nfrom .modules.routing.cbv import EndpointController\nfrom .modules.routing.fbv import fbv_controllers\nfrom .modules.routing.websocket import WebSocketController\nfrom .modules.di.controller import DIController\nfrom .modules.common_dependency.controller import ItemController\nfrom .modules.middleware.controller import MiddlewareController\nfrom .modules.subapp.controller import SubAppController\nfrom .modules.mcp.controller import MCPController\nfrom .modules.mcp.fbv import mcp_fbv_controllers\nfrom .modules.tortoise.controller import UserController\n\n# 注册顺序与文档教程章节顺序保持一致：\n# 路由与视图 → 依赖注入 → 公共依赖 → 中间件 → 子应用 → MCP → Tortoise\napp = provide_app(\n    controllers=[\n        EndpointController,\n        *fbv_controllers,\n        WebSocketController,\n        DIController,\n        ItemController,\n        MiddlewareController,\n        SubAppController,\n        MCPController,\n        *mcp_fbv_controllers,\n        UserController,\n    ]\n)\n"
    },
    {
      "path": "src/test_project/app1/modules/common_dependency/controller.py",
      "content": "from fastapi_boot.core import Controller, Get, Prefix, use_dep\nfrom src.test_project.shared import BaseResp\nfrom .hooks import use_item_exists\nfrom .service import ItemService\n\n\n@Controller('/items', tags=['公共依赖'])\nclass ItemController:\n    @Prefix()\n    class ValidatedItemController:\n        # 嵌套层不继承外层属性，需要各自声明注入\n        item_service: ItemService\n        # use_dep 声明在嵌套层，仅本层接口做路径参数校验\n        item_id = use_dep(use_item_exists)\n\n        @Get('/{item_id}', response_model=BaseResp[str])\n        async def get_item(self):\n            \"\"\"use_dep 校验路径参数后返回物品名\"\"\"\n            return BaseResp(data=self.item_service.name(self.item_id))\n"
    },
    {
      "path": "src/test_project/app1/modules/common_dependency/hooks.py",
      "content": "from typing import Annotated\n\nfrom fastapi import HTTPException, Path\nfrom fastapi_boot.core import inject\n\nfrom .service import ItemService\n\n\ndef use_item_exists(item_id: Annotated[int, Path()]) -> int:\n    \"\"\"确保路径参数对应的物品存在，不存在时返回 404\"\"\"\n    item_service = inject(ItemService)\n    if not item_service.exist(item_id):\n        raise HTTPException(status_code=404, detail='Item Not Found')\n    return item_id\n"
    },
    {
      "path": "src/test_project/app1/modules/common_dependency/service.py",
      "content": "from fastapi_boot.core import Injectable\n\n\n@Injectable\nclass ItemService:\n    def __init__(self) -> None:\n        self.items = {1: '苹果', 2: '香蕉'}\n\n    def exist(self, item_id: int) -> bool:\n        return item_id in self.items\n\n    def name(self, item_id: int) -> str:\n        return self.items[item_id]\n"
    },
    {
      "path": "src/test_project/app1/modules/di/controller.py",
      "content": "from typing import Annotated\n\nfrom fastapi_boot.core import Controller, Get, inject\nfrom src.test_project.shared import BaseResp\nfrom .service import ChineseGreeter, EnglishGreeter, GreetingPack\n\n\n@Controller('/di', tags=['依赖注入'])\nclass DIController:\n    # 类属性命名注入\n    english: Annotated[EnglishGreeter, 'english']\n    # 构造函数注入了 Bean 集合的服务\n    pack: GreetingPack\n\n    @Get('/greet', response_model=BaseResp[str])\n    def greet(self, name: str):\n        \"\"\"命名依赖注入与集合注入示例\"\"\"\n        chinese = inject(ChineseGreeter, 'chinese')\n        text = ' / '.join(\n            [\n                self.english.greet(name),\n                chinese.greet(name),\n                '/'.join(self.pack.all_text()),\n            ]\n        )\n        return BaseResp(data=text)\n"
    },
    {
      "path": "src/test_project/app1/modules/di/service.py",
      "content": "from typing import Annotated\n\nfrom fastapi_boot.core import Bean, Injectable\n\n\nclass GreetingConfig:\n    def __init__(self, prefix: str) -> None:\n        self.prefix = prefix\n\n\n# 无名 @Bean：按类型注册，供按类型注入\n@Bean\ndef default_greeting_config() -> GreetingConfig:\n    return GreetingConfig('hello')\n\n\nclass Greeting:\n    def __init__(self, text: str) -> None:\n        self.text = text\n\n\n# 命名 @Bean：按类型 + 名字注册\n@Bean('hello')\ndef hello_greeting() -> Greeting:\n    return Greeting('hello')\n\n\n@Bean('你好')\ndef chinese_greeting() -> Greeting:\n    return Greeting('你好')\n\n\n# 命名 Bean 也可以是一个集合，用于构造函数注入 list[T]\n@Bean('问候语')\ndef greeting_list() -> list[Greeting]:\n    return [hello_greeting(), chinese_greeting()]\n\n\n# 类属性注入 + 命名注入\n@Injectable('english')\nclass EnglishGreeter:\n    config: GreetingConfig\n\n    def greet(self, name: str) -> str:\n        return f'{self.config.prefix}, {name}'\n\n\n# 构造函数参数注入：按类型 + 名字解析\n@Injectable('chinese')\nclass ChineseGreeter:\n    def __init__(self, greeting: Annotated[Greeting, '你好']) -> None:\n        self.greeting = greeting\n\n    def greet(self, name: str) -> str:\n        return f'{self.greeting.text}，{name}'\n\n\n# 构造函数注入命名 Bean 集合\n@Injectable\nclass GreetingPack:\n    def __init__(self, greetings: Annotated[list[Greeting], '问候语']) -> None:\n        self.greetings = greetings\n\n    def all_text(self) -> list[str]:\n        return [greeting.text for greeting in self.greetings]\n"
    },
    {
      "path": "src/test_project/app1/modules/mcp/controller.py",
      "content": "from fastapi_boot.core import Controller, Get, Prefix, MCPTool\nfrom src.test_project.shared import BaseResp\n\n\n@Controller('/mcp', tags=['MCP'])\nclass MCPController:\n    @MCPTool('greet_tool')\n    @Get('/greet', response_model=BaseResp[str])\n    async def greet(self, name: str):\n        \"\"\"MCP 问候接口\"\"\"\n        return BaseResp(data=f'hello {name}')\n\n    @Prefix()\n    class EchoMCPController:\n        @MCPTool()\n        @Get('/echo/{text}', response_model=BaseResp[dict[str, str]])\n        async def echo(self, text: str):\n            \"\"\"MCP 回显接口\"\"\"\n            return BaseResp(data={'text': text})\n"
    },
    {
      "path": "src/test_project/app1/modules/mcp/fbv.py",
      "content": "from fastapi_boot.core import Controller, Get, MCPTool\nfrom src.test_project.shared import BaseResp\n\n\n# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀\n@MCPTool()\n@Get('/mcp-bare', response_model=BaseResp[dict[str, str]], tags=['MCP'])\ndef mcp_bare_get(q: str):\n    \"\"\"MCP 顶层 FBV 接口\"\"\"\n    return BaseResp(data={'q': q})\n\n\n# 链式 FBV：挂在 Controller 上，共享 Controller 前缀\n@MCPTool()\n@Controller('/mcp-fbv', tags=['MCP']).get('/get', response_model=BaseResp[str])\ndef mcp_fbv_get():\n    \"\"\"MCP 链式 FBV 接口\"\"\"\n    return BaseResp(data='mcp_fbv_get')\n\n\nmcp_fbv_controllers = [mcp_bare_get, mcp_fbv_get]\n"
    },
    {
      "path": "src/test_project/app1/modules/middleware/controller.py",
      "content": "from fastapi import WebSocket\nfrom fastapi_boot.core import (\n    Controller,\n    Get,\n    Prefix,\n    WS,\n    use_http_middleware,\n    use_ws_middleware,\n)\nfrom src.test_project.shared import BaseResp\nfrom src.test_project.app1.modules.middleware.middleware import (\n    counter_plus_one_http_middleware1,\n    counter_plus_one_http_middleware2,\n    scoped_http_middleware,\n    counter_minus_one_websocket_middleware,\n)\n\n\n@Controller('/middleware', tags=['中间件'])\nclass MiddlewareController:\n    http_middlewares = use_http_middleware(\n        counter_plus_one_http_middleware1,\n        counter_plus_one_http_middleware2,\n    )\n    ws_middlewares = use_ws_middleware(\n        counter_minus_one_websocket_middleware, only_message=True\n    )\n\n    @Get('/local', response_model=BaseResp[str])\n    def get_local(self):\n        \"\"\"HTTP 中间件接口\"\"\"\n        print('endpoint /middleware/local')\n        return BaseResp(data='ok')\n\n    @WS('/websocket')\n    async def ws_local(self, websocket: WebSocket):\n        \"\"\"WebSocket 中间件接口\"\"\"\n        await websocket.accept()\n        await websocket.send_json({\"msg\": \"Hello WebSocket\"})\n        await websocket.close()\n\n    # @Prefix 块内的中间件只作用于本层直接定义的接口，与上层隔离\n    @Prefix('/scoped')\n    class ScopedMiddlewareController:\n        scoped_middlewares = use_http_middleware(scoped_http_middleware)\n\n        @Get('/local', response_model=BaseResp[str])\n        def get_scoped_local(self):\n            \"\"\"Prefix 块内中间件接口\"\"\"\n            return BaseResp(data='scoped ok')\n"
    },
    {
      "path": "src/test_project/app1/modules/middleware/middleware.py",
      "content": "from collections.abc import Callable, Coroutine\nfrom typing import Any\nfrom fastapi import Request, Response, WebSocket\nfrom src.test_project.shared import MiddlewareCounter\n\n\nasync def counter_plus_one_http_middleware1(\n    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]\n) -> Response:\n    MiddlewareCounter.count += 1\n    print('mid1 before')\n    response = await call_next(request)\n    print('mid1 after')\n    return response\n\n\nasync def counter_plus_one_http_middleware2(\n    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]\n) -> Response:\n    MiddlewareCounter.count += 1\n    print('mid2 before')\n    response = await call_next(request)\n    print('mid2 after')\n    return response\n\n\nasync def scoped_http_middleware(\n    request: Request, call_next: Callable[[Request], Coroutine[Any, Any, Response]]\n) -> Response:\n    MiddlewareCounter.count += 10\n    print('scoped mid before')\n    response = await call_next(request)\n    print('scoped mid after')\n    return response\n\n\nasync def counter_minus_one_websocket_middleware(\n    ws: WebSocket, call_next: Callable[[WebSocket], Coroutine[Any, Any, None]]\n) -> None:\n    MiddlewareCounter.count -= 1\n    await call_next(ws)\n"
    },
    {
      "path": "src/test_project/app1/modules/routing/cbv.py",
      "content": "from fastapi_boot.core import (\n    Controller,\n    Get,\n    Head,\n    Options,\n    Patch,\n    Post,\n    Prefix,\n    Req,\n    Trace,\n)\nfrom src.test_project.shared import BaseResp\n\n\n@Controller('/cbv', tags=['路由与视图'])\nclass EndpointController:\n    @Get(response_model=BaseResp[str])\n    def cbv_get(self):\n        \"\"\"CBV 基础 GET 接口\"\"\"\n        return BaseResp(data='cbv_get')\n\n    @Req('/multi', methods=['GET', 'POST'], response_model=BaseResp[str])\n    def multi_method(self):\n        \"\"\"多方法路由接口\"\"\"\n        return BaseResp(data='multi_method')\n\n    @Head('/head')\n    def cbv_head(self):\n        \"\"\"HEAD 接口（无响应体）\"\"\"\n        return None\n\n    @Patch('/patch', response_model=BaseResp[str])\n    def cbv_patch(self):\n        \"\"\"PATCH 接口\"\"\"\n        return BaseResp(data='patch')\n\n    @Options('/options', response_model=BaseResp[str])\n    def cbv_options(self):\n        \"\"\"OPTIONS 接口\"\"\"\n        return BaseResp(data='options')\n\n    @Trace('/trace', response_model=BaseResp[str])\n    def cbv_trace(self):\n        \"\"\"TRACE 接口\"\"\"\n        return BaseResp(data='trace')\n\n    # 演示 @Prefix 可以任意层级嵌套，路径会逐层拼接\n    @Prefix('/prefix1')\n    class _:\n        @Prefix('/prefix2')\n        class _:\n            @Prefix('/prefix3')\n            class _:\n                @Prefix('/prefix4')\n                class _:\n                    @Prefix('/prefix5')\n                    class _:\n                        @Prefix('/prefix6')\n                        class _:\n                            @Prefix('/prefix7')\n                            class _:\n                                @Post(response_model=BaseResp[str])\n                                async def cbv_prefix_post(self):\n                                    \"\"\"多层 Prefix 嵌套接口\"\"\"\n                                    return BaseResp(data='cbv_prefix_post')\n"
    },
    {
      "path": "src/test_project/app1/modules/routing/fbv.py",
      "content": "from fastapi_boot.core import Controller, Get\nfrom src.test_project.shared import BaseResp\n\n\n# 模块顶层 FBV：直接挂在应用上，路径不带 Controller 前缀\n@Get('/bare', response_model=BaseResp[dict[str, str]], tags=['路由与视图'])\ndef bare_get(q: str):\n    \"\"\"顶层 FBV 接口\"\"\"\n    return BaseResp(data={'q': q})\n\n\n# 链式 FBV：挂在 Controller 上，共享 Controller 前缀\n@Controller('/fbv', tags=['路由与视图']).put('', response_model=BaseResp[str])\nasync def fbv_put():\n    \"\"\"链式 FBV 接口\"\"\"\n    return BaseResp(data='fbv_put')\n\n\n@Controller('/mcp1', tags=['路由与视图']).get('/get', response_model=BaseResp[dict[str, str]])\ndef get_mcp1(name: str):\n    \"\"\"链式 Controller GET 接口\"\"\"\n    return BaseResp(data={'name': name})\n\n\nfbv_controllers = [bare_get, fbv_put, get_mcp1]\n"
    },
    {
      "path": "src/test_project/app1/modules/routing/websocket.py",
      "content": "from fastapi import WebSocket\nfrom fastapi_boot.core import Controller, WS\n\n\n@Controller('/websocket')\nclass WebSocketController:\n    @WS()\n    async def ws_hello(self, websocket: WebSocket):\n        \"\"\"WebSocket 问候接口\"\"\"\n        await websocket.accept()\n        await websocket.send_json({\"msg\": \"Hello WebSocket\"})\n        await websocket.close()\n"
    },
    {
      "path": "src/test_project/app1/modules/subapp/controller.py",
      "content": "from fastapi_boot.core import Controller, Get\nfrom src.test_project.shared import BaseResp\n\n\n@Controller('/hello', tags=['子应用'])\nclass SubAppController:\n    @Get(response_model=BaseResp[str])\n    def hello(self):\n        \"\"\"app1 子应用接口\"\"\"\n        return BaseResp(data='world from subapp1')\n"
    },
    {
      "path": "src/test_project/app1/modules/tortoise/controller.py",
      "content": "from typing import Annotated\nfrom fastapi import Query\nfrom fastapi_boot.core import Controller, Get, Post, Put, Delete\nfrom src.test_project.shared import BaseResp\nfrom .service import UserService\nfrom .model import UserDTO, UserVO\n\n\n@Controller('/user', tags=['Tortoise'])\nclass UserController:\n    user_service: UserService\n\n    @Get('/all', response_model=BaseResp[list[UserVO]])\n    async def get_all_user(self):\n        \"\"\"查询全部用户\"\"\"\n        users = await self.user_service.get_all()\n        return BaseResp(data=users)\n\n    @Get('/cnt', response_model=BaseResp[int])\n    async def get_user_cnt(self):\n        \"\"\"统计用户数量\"\"\"\n        cnt = await self.user_service.count()\n        return BaseResp(data=cnt)\n\n    @Get(response_model=BaseResp[list[UserVO]])\n    async def get_user_by_name(self, name: Annotated[str, Query(description='用户名')]):\n        \"\"\"查询用户\"\"\"\n        users = await self.user_service.get_by_name(name)\n        return BaseResp(data=users)\n\n    @Post(response_model=BaseResp[int])\n    async def create_user(self, dto: UserDTO):\n        \"\"\"创建用户\"\"\"\n        line_cnt = await self.user_service.create(dto)\n        return BaseResp(data=line_cnt)\n\n    @Put(response_model=BaseResp[int])\n    async def update_user_age(self, dto: UserDTO):\n        \"\"\"更新用户年龄\"\"\"\n        cnt = await self.user_service.update_age(dto)\n        return BaseResp(data=cnt)\n\n    @Delete('/all', response_model=BaseResp[int])\n    async def clear_users(self):\n        \"\"\"清空用户\"\"\"\n        cnt = await self.user_service.clear()\n        return BaseResp(data=cnt)\n\n    @Delete(response_model=BaseResp[int])\n    async def delete_by_name(self, name: Annotated[str, Query(description='用户名')]):\n        \"\"\"删除用户\"\"\"\n        cnt = await self.user_service.delete_by_name(name)\n        return BaseResp(data=cnt)\n"
    },
    {
      "path": "src/test_project/app1/modules/tortoise/dao.py",
      "content": "from fastapi_boot.core import Injectable\nfrom fastapi_boot.tortoise_utils import Sql, Select, Insert, Update, Delete\n\nfrom src.test_project.app1.modules.tortoise.model import User, UserDTO, UserVO\n\n\n# 函数装饰器\n@Select('select * from {user}').fill(user=User.Meta.table)\nasync def get_all_user() -> list[UserVO]: ...\n\n\n# 函数调用\nasync def get_user_by_name(name: str) -> list[UserVO]:\n    return await (\n        Select('select * from {user} where name={name}')\n        .fill(user=User.Meta.table)\n        .execute(list[UserVO], name=name)\n    )\n\n\nasync def count_user() -> int:\n    _, rows = await (\n        Sql('select count(*) as cnt from {table}')\n        .fill(table=User.Meta.table)\n        .execute()\n    )\n    return rows[0]['cnt']\n\n\n@Injectable\nclass UserDao:\n\n    # 方法装饰器\n    @Insert(\"\"\"\n    insert into {table} (name,age) values({user.name}, {user.age})\n    \"\"\").fill(table=User.Meta.table)\n    async def create(self, user: UserDTO) -> int: ...\n\n    @Update('update {table} set age={user.age} where name={user.name}').fill(\n        table=User.Meta.table\n    )\n    async def update_age(self, user: UserDTO) -> int: ...\n\n    async def delete_by_name(self, name: str) -> int:\n        return await (\n            Delete('delete from {table} where name={name}')\n            .fill(table=User.Meta.table)\n            .execute(name=name)\n        )\n\n    @Delete('delete from {table}').fill(table=User.Meta.table)\n    async def clear(self) -> int: ...\n"
    },
    {
      "path": "src/test_project/app1/modules/tortoise/model.py",
      "content": "from pydantic import BaseModel\nfrom tortoise import Model, fields\n\n\nclass User(Model):\n    id = fields.IntField(primary_key=True, generated=True)\n    name = fields.CharField(max_length=20)\n    age = fields.IntField()\n\n    class Meta:\n        table = 'user'\n\n\nclass UserVO(BaseModel):\n    id: int\n    name: str\n    age: int\n\n\nclass UserDTO(UserVO): ...\n"
    },
    {
      "path": "src/test_project/app1/modules/tortoise/service.py",
      "content": "from fastapi_boot.core import Injectable\nfrom .dao import (\n    UserDao,\n    get_all_user,\n    get_user_by_name,\n    count_user,\n)\nfrom .model import UserDTO, UserVO\n\n\n@Injectable\nclass UserService:\n    user_dao: UserDao\n\n    async def get_all(self) -> list[UserVO]:\n        return await get_all_user()\n\n    async def get_by_name(self, name: str) -> list[UserVO]:\n        return await get_user_by_name(name)\n\n    async def count(self) -> int:\n        return await count_user()\n\n    async def create(self, user: UserDTO) -> int:\n        return await self.user_dao.create(user)\n\n    async def update_age(self, user: UserDTO) -> int:\n        return await self.user_dao.update_age(user)\n\n    async def delete_by_name(self, name: str) -> int:\n        return await self.user_dao.delete_by_name(name)\n\n    async def clear(self) -> int:\n        return await self.user_dao.clear()\n"
    },
    {
      "path": "src/test_project/app2/demo/controller.py",
      "content": "from fastapi_boot.core import Controller, Get\nfrom src.test_project.shared import BaseResp\n\n\n@Controller('/hello', tags=['子应用'])\nclass SubAppController:\n    @Get(response_model=BaseResp[str])\n    def hello(self):\n        \"\"\"app2 子应用接口\"\"\"\n        return BaseResp(data='world from subapp2')\n"
    },
    {
      "path": "src/test_project/app2/demo/model.py",
      "content": "from pydantic import BaseModel\n\n\nclass User(BaseModel):\n    id: str\n    name: str\n    gender: str\n    position: str\n    department: str\n    level: int\n\n\ndef make_user(user_id: str, position: str) -> User:\n    return User(\n        id=user_id,\n        name='张三',\n        gender='男',\n        position=position,\n        department='平台研发',\n        level=1,\n    )\n"
    },
    {
      "path": "src/test_project/app2/main.py",
      "content": "from typing import Annotated\n\nfrom fastapi import FastAPI, Path\n\nfrom fastapi_boot.core import provide_app\nfrom src.test_project.shared import BaseResp\nfrom .demo.controller import SubAppController\nfrom .demo.model import User, make_user\nfrom .mcp.tools import register_mcp_tools\n\napp = FastAPI()\n# 显式传入自定义 FastMCP 实例，演示与原生 @mcp.tool 共用\nmcp = app.mcp()\nprovide_app(app=app, controllers=[SubAppController], mcp=mcp)\n\n\n@app.get('/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])\ndef get_user(\n    user_id: Annotated[str, Path()], position: str\n) -> BaseResp[User]:\n    \"\"\"查询用户信息\"\"\"\n    return BaseResp.ok(data=make_user(user_id, position))\n\n\nregister_mcp_tools(app, mcp)\n"
    },
    {
      "path": "src/test_project/app2/mcp/tools.py",
      "content": "from typing import Annotated\n\nfrom fastapi import FastAPI, Path\nfrom fastmcp import FastMCP\n\nfrom src.test_project.shared import BaseResp\nfrom src.test_project.app2.demo.model import User, make_user\n\n\ndef register_mcp_tools(app: FastAPI, mcp: FastMCP) -> None:\n    @mcp.tool\n    @app.get('/mcp/user/{user_id}', response_model=BaseResp[User], tags=['MCP'])\n    def get_user(\n        user_id: Annotated[str, Path()], position: str\n    ) -> BaseResp[User]:\n        \"\"\"MCP 查询用户信息\"\"\"\n        return BaseResp.ok(data=make_user(user_id, position))\n"
    },
    {
      "path": "src/test_project/event.py",
      "content": "from src.test_project.app1.config import TortoiseConfig\n\nfrom tortoise.contrib.fastapi import RegisterTortoise\n\nlifespan = RegisterTortoise(\n    db_url=TortoiseConfig.db_url,\n    modules=dict(models=TortoiseConfig.modules),\n    generate_schemas=True,\n)\n"
    },
    {
      "path": "src/test_project/shared.py",
      "content": "from typing import Generic, TypeVar\nfrom pydantic import BaseModel\n\nT = TypeVar('T')\n\n\nclass BaseResp(BaseModel, Generic[T]):\n    code: int = 200\n    msg: str = '请求成功'\n    data: T | None = None\n\n    @classmethod\n    def ok(cls, msg: str = '请求成功', data: T | None = None) -> 'BaseResp[T]':\n        return cls(msg=msg, data=data)\n\n\nclass MiddlewareCounter:\n    count = 0\n"
    }
  ]
}
```

#### `website/examples/feature/openapi/app1.json`

- 状态：新增，改动 +1046 / -0

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "FastAPI",
    "version": "0.1.0"
  },
  "paths": {
    "/cbv": {
      "get": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Get",
        "description": "CBV 基础 GET 接口",
        "operationId": "cbv_get_cbv_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/cbv/multi": {
      "get": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Multi Method",
        "description": "多方法路由接口",
        "operationId": "multi_method_cbv_multi_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      },
      "post": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Multi Method",
        "description": "多方法路由接口",
        "operationId": "multi_method_cbv_multi_post",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/cbv/head": {
      "head": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Head",
        "description": "HEAD 接口（无响应体）",
        "operationId": "cbv_head_cbv_head_head",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {}
              }
            }
          }
        }
      }
    },
    "/cbv/patch": {
      "patch": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Patch",
        "description": "PATCH 接口",
        "operationId": "cbv_patch_cbv_patch_patch",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/cbv/options": {
      "options": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Options",
        "description": "OPTIONS 接口",
        "operationId": "cbv_options_cbv_options_options",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/cbv/trace": {
      "trace": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Trace",
        "description": "TRACE 接口",
        "operationId": "cbv_trace_cbv_trace_trace",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/cbv/prefix1/prefix2/prefix3/prefix4/prefix5/prefix6/prefix7": {
      "post": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Cbv Prefix Post",
        "description": "多层 Prefix 嵌套接口",
        "operationId": "cbv_prefix_post_cbv_prefix1_prefix2_prefix3_prefix4_prefix5_prefix6_prefix7_post",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/bare": {
      "get": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Bare Get",
        "description": "顶层 FBV 接口",
        "operationId": "bare_get_bare_get",
        "parameters": [
          {
            "name": "q",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Q"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_dict_str__str__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/fbv": {
      "put": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Fbv Put",
        "description": "链式 FBV 接口",
        "operationId": "fbv_put_fbv_put",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/mcp1/get": {
      "get": {
        "tags": [
          "路由与视图"
        ],
        "summary": "Get Mcp1",
        "description": "链式 Controller GET 接口",
        "operationId": "get_mcp1_mcp1_get_get",
        "parameters": [
          {
            "name": "name",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Name"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_dict_str__str__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/di/greet": {
      "get": {
        "tags": [
          "依赖注入"
        ],
        "summary": "Greet",
        "description": "命名依赖注入与集合注入示例",
        "operationId": "greet_di_greet_get",
        "parameters": [
          {
            "name": "name",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Name"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/items/{item_id}": {
      "get": {
        "tags": [
          "公共依赖"
        ],
        "summary": "Get Item",
        "description": "use_dep 校验路径参数后返回物品名",
        "operationId": "get_item_items__item_id__get",
        "parameters": [
          {
            "name": "item_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "title": "Item Id"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/middleware/local": {
      "get": {
        "tags": [
          "中间件"
        ],
        "summary": "Get Local",
        "description": "HTTP 中间件接口",
        "operationId": "get_local_middleware_local_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/middleware/scoped/local": {
      "get": {
        "tags": [
          "中间件"
        ],
        "summary": "Get Scoped Local",
        "description": "Prefix 块内中间件接口",
        "operationId": "get_scoped_local_middleware_scoped_local_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/hello": {
      "get": {
        "tags": [
          "子应用"
        ],
        "summary": "Hello",
        "description": "app1 子应用接口",
        "operationId": "hello_hello_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/mcp/greet": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Greet",
        "description": "MCP 问候接口",
        "operationId": "greet_mcp_greet_get",
        "parameters": [
          {
            "name": "name",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Name"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/mcp/echo/{text}": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Echo",
        "description": "MCP 回显接口",
        "operationId": "echo_mcp_echo__text__get",
        "parameters": [
          {
            "name": "text",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Text"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_dict_str__str__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/mcp-bare": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Mcp Bare Get",
        "description": "MCP 顶层 FBV 接口",
        "operationId": "mcp_bare_get_mcp_bare_get",
        "parameters": [
          {
            "name": "q",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Q"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_dict_str__str__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/mcp-fbv/get": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Mcp Fbv Get",
        "description": "MCP 链式 FBV 接口",
        "operationId": "mcp_fbv_get_mcp_fbv_get_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/user/all": {
      "get": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Get All User",
        "description": "查询全部用户",
        "operationId": "get_all_user_user_all_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_list_UserVO__"
                }
              }
            }
          }
        }
      },
      "delete": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Clear Users",
        "description": "清空用户",
        "operationId": "clear_users_user_all_delete",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          }
        }
      }
    },
    "/user/cnt": {
      "get": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Get User Cnt",
        "description": "统计用户数量",
        "operationId": "get_user_cnt_user_cnt_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          }
        }
      }
    },
    "/user": {
      "get": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Get User By Name",
        "description": "查询用户",
        "operationId": "get_user_by_name_user_get",
        "parameters": [
          {
            "name": "name",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "description": "用户名",
              "title": "Name"
            },
            "description": "用户名"
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_list_UserVO__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      },
      "post": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Create User",
        "description": "创建用户",
        "operationId": "create_user_user_post",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UserDTO"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      },
      "put": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Update User Age",
        "description": "更新用户年龄",
        "operationId": "update_user_age_user_put",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UserDTO"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      },
      "delete": {
        "tags": [
          "Tortoise"
        ],
        "summary": "Delete By Name",
        "description": "删除用户",
        "operationId": "delete_by_name_user_delete",
        "parameters": [
          {
            "name": "name",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "description": "用户名",
              "title": "Name"
            },
            "description": "用户名"
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "BaseResp_dict_str__str__": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "additionalProperties": {
                  "type": "string"
                },
                "type": "object"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[dict[str, str]]"
      },
      "BaseResp_int_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "type": "integer"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[int]"
      },
      "BaseResp_list_UserVO__": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "items": {
                  "$ref": "#/components/schemas/UserVO"
                },
                "type": "array"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[list[UserVO]]"
      },
      "BaseResp_str_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[str]"
      },
      "HTTPValidationError": {
        "properties": {
          "detail": {
            "items": {
              "$ref": "#/components/schemas/ValidationError"
            },
            "type": "array",
            "title": "Detail"
          }
        },
        "type": "object",
        "title": "HTTPValidationError"
      },
      "UserDTO": {
        "properties": {
          "id": {
            "type": "integer",
            "title": "Id"
          },
          "name": {
            "type": "string",
            "title": "Name"
          },
          "age": {
            "type": "integer",
            "title": "Age"
          }
        },
        "type": "object",
        "required": [
          "id",
          "name",
          "age"
        ],
        "title": "UserDTO"
      },
      "UserVO": {
        "properties": {
          "id": {
            "type": "integer",
            "title": "Id"
          },
          "name": {
            "type": "string",
            "title": "Name"
          },
          "age": {
            "type": "integer",
            "title": "Age"
          }
        },
        "type": "object",
        "required": [
          "id",
          "name",
          "age"
        ],
        "title": "UserVO"
      },
      "ValidationError": {
        "properties": {
          "loc": {
            "items": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "integer"
                }
              ]
            },
            "type": "array",
            "title": "Location"
          },
          "msg": {
            "type": "string",
            "title": "Message"
          },
          "type": {
            "type": "string",
            "title": "Error Type"
          },
          "input": {
            "title": "Input"
          },
          "ctx": {
            "type": "object",
            "title": "Context"
          }
        },
        "type": "object",
        "required": [
          "loc",
          "msg",
          "type"
        ],
        "title": "ValidationError"
      }
    }
  },
  "servers": [
    {
      "url": "/app1"
    }
  ]
}
```

#### `website/examples/feature/openapi/app2.json`

- 状态：新增，改动 +288 / -0

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "FastAPI",
    "version": "0.1.0"
  },
  "paths": {
    "/hello": {
      "get": {
        "tags": [
          "子应用"
        ],
        "summary": "Hello",
        "description": "app2 子应用接口",
        "operationId": "hello_hello_get",
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_str_"
                }
              }
            }
          }
        }
      }
    },
    "/user/{user_id}": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Get User",
        "description": "查询用户信息",
        "operationId": "get_user_user__user_id__get",
        "parameters": [
          {
            "name": "user_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "title": "User Id"
            }
          },
          {
            "name": "position",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Position"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_User_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/mcp/user/{user_id}": {
      "get": {
        "tags": [
          "MCP"
        ],
        "summary": "Get User",
        "description": "MCP 查询用户信息",
        "operationId": "get_user_mcp_user__user_id__get",
        "parameters": [
          {
            "name": "user_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "title": "User Id"
            }
          },
          {
            "name": "position",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "title": "Position"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_User_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "BaseResp_User_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/User"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "type": "object",
        "title": "BaseResp[User]"
      },
      "BaseResp_str_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[str]"
      },
      "HTTPValidationError": {
        "properties": {
          "detail": {
            "items": {
              "$ref": "#/components/schemas/ValidationError"
            },
            "type": "array",
            "title": "Detail"
          }
        },
        "type": "object",
        "title": "HTTPValidationError"
      },
      "User": {
        "properties": {
          "id": {
            "type": "string",
            "title": "Id"
          },
          "name": {
            "type": "string",
            "title": "Name"
          },
          "gender": {
            "type": "string",
            "title": "Gender"
          },
          "position": {
            "type": "string",
            "title": "Position"
          },
          "department": {
            "type": "string",
            "title": "Department"
          },
          "level": {
            "type": "integer",
            "title": "Level"
          }
        },
        "type": "object",
        "required": [
          "id",
          "name",
          "gender",
          "position",
          "department",
          "level"
        ],
        "title": "User"
      },
      "ValidationError": {
        "properties": {
          "loc": {
            "items": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "integer"
                }
              ]
            },
            "type": "array",
            "title": "Location"
          },
          "msg": {
            "type": "string",
            "title": "Message"
          },
          "type": {
            "type": "string",
            "title": "Error Type"
          },
          "input": {
            "title": "Input"
          },
          "ctx": {
            "type": "object",
            "title": "Context"
          }
        },
        "type": "object",
        "required": [
          "loc",
          "msg",
          "type"
        ],
        "title": "ValidationError"
      }
    }
  },
  "servers": [
    {
      "url": "/app2"
    }
  ]
}
```

#### `website/examples/order/endpoint_map.json`

- 状态：新增，改动 +54 / -0

```json
{
  "order": {
    "GET /users/all": {
      "file": "src/order_system/modules/user/controller.py",
      "startLine": 15,
      "endLine": 22
    },
    "GET /users/{user_id}": {
      "file": "src/order_system/modules/user/controller.py",
      "startLine": 24,
      "endLine": 30
    },
    "POST /users": {
      "file": "src/order_system/modules/user/controller.py",
      "startLine": 32,
      "endLine": 35
    },
    "GET /menu/dishes": {
      "file": "src/order_system/modules/menu/controller.py",
      "startLine": 15,
      "endLine": 22
    },
    "GET /menu/dishes/{dish_id}": {
      "file": "src/order_system/modules/menu/controller.py",
      "startLine": 24,
      "endLine": 30
    },
    "POST /menu/dishes": {
      "file": "src/order_system/modules/menu/controller.py",
      "startLine": 32,
      "endLine": 35
    },
    "GET /orders/all": {
      "file": "src/order_system/modules/order/controller.py",
      "startLine": 26,
      "endLine": 33
    },
    "GET /orders/{order_id}": {
      "file": "src/order_system/modules/order/controller.py",
      "startLine": 35,
      "endLine": 41
    },
    "POST /orders": {
      "file": "src/order_system/modules/order/controller.py",
      "startLine": 50,
      "endLine": 55
    },
    "POST /orders/{order_id}/cancel": {
      "file": "src/order_system/modules/order/controller.py",
      "startLine": 57,
      "endLine": 64
    }
  }
}
```

#### `website/examples/order/files.json`

- 状态：新增，改动 +109 / -0

```json
{
  "name": "order_system",
  "files": [
    {
      "path": "main.py",
      "content": "import uvicorn\n\n\nif __name__ == '__main__':\n    uvicorn.run('src.order_system.app:app', port=8001, reload=True)\n"
    },
    {
      "path": "src/order_system/app.py",
      "content": "from fastapi import FastAPI\n\nfrom fastapi_boot.core import provide_app\nfrom src.order_system.shared.lifespan import lifespan\nfrom src.order_system.modules.menu.controller import MenuController\nfrom src.order_system.modules.order.controller import OrderController\nfrom src.order_system.modules.user.controller import UserController\n\napp = provide_app(\n    app=FastAPI(lifespan=lifespan),\n    controllers=[UserController, MenuController, OrderController],\n)\n"
    },
    {
      "path": "src/order_system/config.py",
      "content": "from typing import Final\n\n\nclass TortoiseConfig:\n    db_url: Final[str] = 'sqlite://:memory:'\n    modules: Final[list[str]] = ['src.order_system.shared.models']\n"
    },
    {
      "path": "src/order_system/modules/menu/controller.py",
      "content": "from typing import Annotated\n\nfrom fastapi import Depends, HTTPException\nfrom fastapi_boot.core import Controller, Get, Post\nfrom src.order_system.shared.hooks.use_pagination import use_pagination\nfrom src.order_system.shared.schema import BaseResp\nfrom src.order_system.modules.menu.schema import DishCreate, DishVO\nfrom src.order_system.modules.menu.service import MenuService\n\n\n@Controller('/menu', tags=['菜品'])\nclass MenuController:\n    menu_service: MenuService\n\n    @Get('/dishes', response_model=BaseResp[list[DishVO]])\n    async def get_all_dishes(\n        self, page: Annotated[dict[str, int], Depends(use_pagination)]\n    ):\n        \"\"\"查询全部菜品\"\"\"\n        return BaseResp(\n            data=await self.menu_service.get_all(page['offset'], page['limit'])\n        )\n\n    @Get('/dishes/{dish_id}', response_model=BaseResp[DishVO])\n    async def get_dish(self, dish_id: int):\n        \"\"\"查询菜品详情\"\"\"\n        dish = await self.menu_service.get_by_id(dish_id)\n        if dish is None:\n            raise HTTPException(status_code=404, detail='Dish Not Found')\n        return BaseResp(data=dish)\n\n    @Post('/dishes', response_model=BaseResp[int])\n    async def create_dish(self, dto: DishCreate):\n        \"\"\"新增菜品\"\"\"\n        return BaseResp(data=await self.menu_service.create(dto))\n"
    },
    {
      "path": "src/order_system/modules/menu/dao.py",
      "content": "from fastapi_boot.core import Injectable\nfrom fastapi_boot.tortoise_utils import Insert, Select, Update\nfrom src.order_system.shared.models import Dish\nfrom src.order_system.modules.menu.schema import DishCreate, DishVO\n\n\n@Injectable\nclass MenuDao:\n    @Insert('insert into \"{table}\" (name, price, stock) values ({dish.name}, {dish.price}, {dish.stock})').fill(\n        table=Dish.Meta.table\n    )\n    async def create(self, dish: DishCreate) -> int: ...\n\n    @Select('select * from \"{table}\" order by id limit {limit} offset {offset}').fill(\n        table=Dish.Meta.table\n    )\n    async def get_all(self, offset: int, limit: int) -> list[DishVO]: ...\n\n    @Select('select * from \"{table}\" where id={id}').fill(table=Dish.Meta.table)\n    async def get_by_id(self, id: int) -> DishVO: ...\n\n    @Update('update \"{table}\" set stock = stock - {quantity} where id={id}').fill(\n        table=Dish.Meta.table\n    )\n    async def reduce_stock(self, id: int, quantity: int) -> int: ...\n\n    @Update('update \"{table}\" set stock = stock + {quantity} where id={id}').fill(\n        table=Dish.Meta.table\n    )\n    async def increase_stock(self, id: int, quantity: int) -> int: ...\n"
    },
    {
      "path": "src/order_system/modules/menu/schema.py",
      "content": "from pydantic import BaseModel, Field\n\n\nclass DishCreate(BaseModel):\n    name: str = Field(max_length=50)\n    price: int = Field(gt=0)\n    stock: int = Field(ge=0)\n\n\nclass DishVO(BaseModel):\n    id: int\n    name: str\n    price: int\n    stock: int\n"
    },
    {
      "path": "src/order_system/modules/menu/service.py",
      "content": "from fastapi_boot.core import Injectable\nfrom src.order_system.modules.menu.dao import MenuDao\nfrom src.order_system.modules.menu.schema import DishCreate, DishVO\n\n\n@Injectable\nclass MenuService:\n    menu_dao: MenuDao\n\n    async def create(self, dto: DishCreate) -> int:\n        return await self.menu_dao.create(dto)\n\n    async def get_all(self, offset: int, limit: int) -> list[DishVO]:\n        return await self.menu_dao.get_all(offset, limit)\n\n    async def get_by_id(self, dish_id: int) -> DishVO | None:\n        return await self.menu_dao.get_by_id(dish_id)\n\n    async def has_stock(self, dish_id: int, quantity: int) -> bool:\n        dish = await self.menu_dao.get_by_id(dish_id)\n        return dish is not None and dish.stock >= quantity\n\n    async def reduce_stock(self, dish_id: int, quantity: int) -> int:\n        return await self.menu_dao.reduce_stock(dish_id, quantity)\n"
    },
    {
      "path": "src/order_system/modules/order/controller.py",
      "content": "from typing import Annotated\n\nfrom fastapi import Depends, HTTPException\nfrom fastapi_boot.core import (\n    Controller,\n    Get,\n    Prefix,\n    Post,\n    use_dep,\n    use_http_middleware,\n)\nfrom src.order_system.shared.hooks.use_auth import use_current_user_id\nfrom src.order_system.shared.hooks.use_pagination import use_pagination\nfrom src.order_system.shared.middlewares.request_log import request_log_middleware\nfrom src.order_system.shared.schema import BaseResp\nfrom src.order_system.modules.order.schema import OrderCreate, OrderVO\nfrom src.order_system.modules.order.service import OrderService\n\n\n@Controller('/orders', tags=['订单'])\nclass OrderController:\n    order_service: OrderService\n    # 日志中间件只作用于本层直接定义的查询接口\n    log = use_http_middleware(request_log_middleware)\n\n    @Get('/all', response_model=BaseResp[list[OrderVO]])\n    async def get_all_orders(\n        self, page: Annotated[dict[str, int], Depends(use_pagination)]\n    ):\n        \"\"\"查询全部订单\"\"\"\n        return BaseResp(\n            data=await self.order_service.get_all(page['offset'], page['limit'])\n        )\n\n    @Get('/{order_id}', response_model=BaseResp[OrderVO])\n    async def get_order(self, order_id: int):\n        \"\"\"查询订单详情\"\"\"\n        order = await self.order_service.get_by_id(order_id)\n        if order is None:\n            raise HTTPException(status_code=404, detail='Order Not Found')\n        return BaseResp(data=order)\n\n    # 写操作收敛到同一层：该层单独做登录校验与日志，查询接口不受影响\n    @Prefix()\n    class AuthorizedOrderController:\n        order_service: OrderService\n        current_user_id: int = use_dep(use_current_user_id)\n        log = use_http_middleware(request_log_middleware)\n\n        @Post(response_model=BaseResp[int])\n        async def create_order(self, dto: OrderCreate):\n            \"\"\"创建订单\"\"\"\n            return BaseResp(\n                data=await self.order_service.create_order(dto, self.current_user_id)\n            )\n\n        @Post('/{order_id}/cancel', response_model=BaseResp[OrderVO])\n        async def cancel_order(self, order_id: int):\n            \"\"\"取消订单\"\"\"\n            return BaseResp(\n                data=await self.order_service.cancel_order(\n                    order_id, self.current_user_id\n                )\n            )\n"
    },
    {
      "path": "src/order_system/modules/order/dao.py",
      "content": "from fastapi_boot.core import Injectable\nfrom fastapi_boot.tortoise_utils import Insert, Select, Update\nfrom src.order_system.shared.models import Order\nfrom src.order_system.modules.order.schema import OrderCreate, OrderVO\n\n\n@Injectable\nclass OrderDao:\n    @Insert(\n        'insert into \"{table}\" (user_id, dish_id, quantity, status) '\n        \"values ({order.user_id}, {order.dish_id}, {order.quantity}, 'created')\"\n    ).fill(table=Order.Meta.table)\n    async def create(self, order: OrderCreate) -> int: ...\n\n    @Select('select * from \"{table}\" order by id limit {limit} offset {offset}').fill(\n        table=Order.Meta.table\n    )\n    async def get_all(self, offset: int, limit: int) -> list[OrderVO]: ...\n\n    @Select('select * from \"{table}\" where id={id}').fill(table=Order.Meta.table)\n    async def get_by_id(self, id: int) -> OrderVO: ...\n\n    @Update('update \"{table}\" set status={status} where id={id}').fill(\n        table=Order.Meta.table\n    )\n    async def update_status(self, id: int, status: str) -> int: ...\n"
    },
    {
      "path": "src/order_system/modules/order/schema.py",
      "content": "from typing import Literal\nfrom pydantic import BaseModel, Field\n\n\nclass OrderCreate(BaseModel):\n    user_id: int\n    dish_id: int\n    quantity: int = Field(gt=0)\n\n\nclass OrderVO(BaseModel):\n    id: int\n    user_id: int\n    dish_id: int\n    quantity: int\n    status: Literal['created', 'cancelled']\n"
    },
    {
      "path": "src/order_system/modules/order/service.py",
      "content": "from fastapi import HTTPException\nfrom fastapi_boot.core import Injectable\nfrom src.order_system.modules.menu.dao import MenuDao\nfrom src.order_system.modules.order.dao import OrderDao\nfrom src.order_system.modules.order.schema import OrderCreate, OrderVO\nfrom src.order_system.modules.user.dao import UserDao\n\n\n@Injectable\nclass OrderService:\n    order_dao: OrderDao\n    menu_dao: MenuDao\n    user_dao: UserDao\n\n    async def create_order(self, dto: OrderCreate, current_user_id: int) -> int:\n        # 只能以当前登录用户身份下单，禁止替他人下单\n        if dto.user_id != current_user_id:\n            raise HTTPException(status_code=403, detail='Forbidden')\n        if await self.user_dao.get_by_id(dto.user_id) is None:\n            raise HTTPException(status_code=404, detail='User Not Found')\n        dish = await self.menu_dao.get_by_id(dto.dish_id)\n        if dish is None:\n            raise HTTPException(status_code=404, detail='Dish Not Found')\n        if dish.stock < dto.quantity:\n            raise HTTPException(status_code=400, detail='Out of stock')\n        line_cnt = await self.order_dao.create(dto)\n        await self.menu_dao.reduce_stock(dto.dish_id, dto.quantity)\n        return line_cnt\n\n    async def cancel_order(self, order_id: int, current_user_id: int) -> OrderVO:\n        order = await self.order_dao.get_by_id(order_id)\n        if order is None:\n            raise HTTPException(status_code=404, detail='Order Not Found')\n        # 只能取消自己的订单\n        if order.user_id != current_user_id:\n            raise HTTPException(status_code=403, detail='Forbidden')\n        if order.status != 'created':\n            raise HTTPException(status_code=400, detail='Order Already Cancelled')\n        await self.order_dao.update_status(order_id, 'cancelled')\n        await self.menu_dao.increase_stock(order.dish_id, order.quantity)\n        updated = await self.order_dao.get_by_id(order_id)\n        if updated is None:\n            raise HTTPException(status_code=404, detail='Order Not Found')\n        return updated\n\n    async def get_all(self, offset: int, limit: int) -> list[OrderVO]:\n        return await self.order_dao.get_all(offset, limit)\n\n    async def get_by_id(self, order_id: int) -> OrderVO | None:\n        return await self.order_dao.get_by_id(order_id)\n"
    },
    {
      "path": "src/order_system/modules/user/controller.py",
      "content": "from typing import Annotated\n\nfrom fastapi import Depends, HTTPException\nfrom fastapi_boot.core import Controller, Get, Post\nfrom src.order_system.shared.hooks.use_pagination import use_pagination\nfrom src.order_system.shared.schema import BaseResp\nfrom src.order_system.modules.user.schema import UserCreate, UserVO\nfrom src.order_system.modules.user.service import UserService\n\n\n@Controller('/users', tags=['用户'])\nclass UserController:\n    user_service: UserService\n\n    @Get('/all', response_model=BaseResp[list[UserVO]])\n    async def get_all_users(\n        self, page: Annotated[dict[str, int], Depends(use_pagination)]\n    ):\n        \"\"\"查询全部用户\"\"\"\n        return BaseResp(\n            data=await self.user_service.get_all(page['offset'], page['limit'])\n        )\n\n    @Get('/{user_id}', response_model=BaseResp[UserVO])\n    async def get_user(self, user_id: int):\n        \"\"\"查询用户详情\"\"\"\n        user = await self.user_service.get_by_id(user_id)\n        if user is None:\n            raise HTTPException(status_code=404, detail='User Not Found')\n        return BaseResp(data=user)\n\n    @Post(response_model=BaseResp[int])\n    async def create_user(self, dto: UserCreate):\n        \"\"\"创建用户\"\"\"\n        return BaseResp(data=await self.user_service.create(dto))\n"
    },
    {
      "path": "src/order_system/modules/user/dao.py",
      "content": "from fastapi_boot.core import Injectable\nfrom fastapi_boot.tortoise_utils import Insert, Select\nfrom src.order_system.shared.models import User\nfrom src.order_system.modules.user.schema import UserCreate, UserVO\n\n\n@Injectable\nclass UserDao:\n    @Insert('insert into \"{table}\" (name, phone) values ({user.name}, {user.phone})').fill(\n        table=User.Meta.table\n    )\n    async def create(self, user: UserCreate) -> int: ...\n\n    @Select('select * from \"{table}\" order by id limit {limit} offset {offset}').fill(\n        table=User.Meta.table\n    )\n    async def get_all(self, offset: int, limit: int) -> list[UserVO]: ...\n\n    @Select('select * from \"{table}\" where id={id}').fill(table=User.Meta.table)\n    async def get_by_id(self, id: int) -> UserVO: ...\n"
    },
    {
      "path": "src/order_system/modules/user/schema.py",
      "content": "from pydantic import BaseModel, Field\n\n\nclass UserCreate(BaseModel):\n    name: str = Field(max_length=20)\n    phone: str\n\n\nclass UserVO(BaseModel):\n    id: int\n    name: str\n    phone: str\n"
    },
    {
      "path": "src/order_system/modules/user/service.py",
      "content": "from fastapi_boot.core import Injectable\nfrom src.order_system.modules.user.dao import UserDao\nfrom src.order_system.modules.user.schema import UserCreate, UserVO\n\n\n@Injectable\nclass UserService:\n    user_dao: UserDao\n\n    async def create(self, dto: UserCreate) -> int:\n        return await self.user_dao.create(dto)\n\n    async def get_all(self, offset: int, limit: int) -> list[UserVO]:\n        return await self.user_dao.get_all(offset, limit)\n\n    async def get_by_id(self, user_id: int) -> UserVO | None:\n        return await self.user_dao.get_by_id(user_id)\n"
    },
    {
      "path": "src/order_system/shared/hooks/__init__.py",
      "content": ""
    },
    {
      "path": "src/order_system/shared/hooks/use_auth.py",
      "content": "from typing import Annotated\n\nfrom fastapi import Header, HTTPException\n\n\ndef use_current_user_id(\n    authorization: Annotated[\n        str | None,\n        Header(\n            alias='Authorization',\n            examples={'demo': {'value': 'Bearer 1'}},  # type: ignore[arg-type]\n        ),\n    ] = None,\n) -> int:\n    \"\"\"从 Authorization 头解析 Bearer 后的用户 ID（演示用法）；缺失或非法返回 401\"\"\"\n    if not authorization or not authorization.startswith('Bearer '):\n        raise HTTPException(\n            status_code=401, detail='Missing or invalid Authorization header'\n        )\n    token = authorization[len('Bearer ') :].strip()\n    try:\n        user_id = int(token)\n    except ValueError:\n        raise HTTPException(status_code=401, detail='Invalid token')\n    if user_id <= 0:\n        raise HTTPException(status_code=401, detail='Invalid token')\n    return user_id\n"
    },
    {
      "path": "src/order_system/shared/hooks/use_pagination.py",
      "content": "from fastapi import Query\n\n\ndef use_pagination(\n    page: int = Query(1, ge=1, description='页码，从 1 开始'),\n    page_size: int = Query(10, ge=1, le=100, description='每页数量'),\n) -> dict[str, int]:\n    \"\"\"公共分页 hook：转换为 SQL 的 offset / limit\"\"\"\n    return {'offset': (page - 1) * page_size, 'limit': page_size}\n"
    },
    {
      "path": "src/order_system/shared/lifespan.py",
      "content": "from contextlib import asynccontextmanager\nfrom fastapi import FastAPI\nfrom tortoise.contrib.fastapi import RegisterTortoise\n\nfrom src.order_system.config import TortoiseConfig\nfrom src.order_system.shared.models import Dish, User\n\n_register = RegisterTortoise(\n    db_url=TortoiseConfig.db_url,\n    modules={'models': TortoiseConfig.modules},\n    generate_schemas=True,\n)\n\n\n@asynccontextmanager\nasync def lifespan(_: FastAPI):\n    async with _register:\n        await User.create(id=1, name='张三', phone='13800000000')\n        await Dish.create(id=1, name='宫保鸡丁', price=28, stock=10)\n        await Dish.create(id=2, name='鱼香肉丝', price=26, stock=8)\n        yield\n"
    },
    {
      "path": "src/order_system/shared/middlewares/__init__.py",
      "content": ""
    },
    {
      "path": "src/order_system/shared/middlewares/request_log.py",
      "content": "import time\nfrom collections.abc import Callable, Coroutine\nfrom typing import Any\n\nfrom fastapi import Request, Response\n\n\nasync def request_log_middleware(\n    request: Request,\n    call_next: Callable[[Request], Coroutine[Any, Any, Response]],\n) -> Response:\n    \"\"\"记录请求方法、路径、状态码与耗时，并回写耗时响应头\"\"\"\n    start = time.perf_counter()\n    response = await call_next(request)\n    cost_ms = (time.perf_counter() - start) * 1000\n    print(\n        f'{request.method} {request.url.path} -> '\n        f'{response.status_code} ({cost_ms:.1f}ms)'\n    )\n    response.headers['X-Request-Duration-Ms'] = f'{cost_ms:.1f}'\n    return response\n"
    },
    {
      "path": "src/order_system/shared/models/__init__.py",
      "content": "from .menu import Dish\nfrom .order import Order\nfrom .user import User\n\n__all__ = ['Dish', 'Order', 'User']\n"
    },
    {
      "path": "src/order_system/shared/models/menu.py",
      "content": "from tortoise import Model, fields\n\n\nclass Dish(Model):\n    id = fields.IntField(primary_key=True, generated=True)\n    name = fields.CharField(max_length=50)\n    price = fields.IntField()\n    stock = fields.IntField()\n\n    class Meta:\n        table = 'dish'\n"
    },
    {
      "path": "src/order_system/shared/models/order.py",
      "content": "from tortoise import Model, fields\n\n\nclass Order(Model):\n    id = fields.IntField(primary_key=True, generated=True)\n    user_id = fields.IntField()\n    dish_id = fields.IntField()\n    quantity = fields.IntField()\n    status = fields.CharField(max_length=20, default='created')\n\n    class Meta:\n        table = 'order'\n"
    },
    {
      "path": "src/order_system/shared/models/user.py",
      "content": "from tortoise import Model, fields\n\n\nclass User(Model):\n    id = fields.IntField(primary_key=True, generated=True)\n    name = fields.CharField(max_length=20)\n    phone = fields.CharField(max_length=20)\n\n    class Meta:\n        table = 'user'\n"
    },
    {
      "path": "src/order_system/shared/schema.py",
      "content": "from typing import Generic, TypeVar\nfrom pydantic import BaseModel\n\nT = TypeVar('T')\n\n\nclass BaseResp(BaseModel, Generic[T]):\n    code: int = 200\n    msg: str = '请求成功'\n    data: T | None = None\n"
    }
  ]
}
```

#### `website/examples/order/openapi/order.json`

- 状态：新增，改动 +941 / -0

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "FastAPI",
    "version": "0.1.0"
  },
  "paths": {
    "/users/all": {
      "get": {
        "tags": [
          "用户"
        ],
        "summary": "Get All Users",
        "description": "查询全部用户",
        "operationId": "get_all_users_users_all_get",
        "parameters": [
          {
            "name": "page",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "description": "页码，从 1 开始",
              "default": 1,
              "title": "Page"
            },
            "description": "页码，从 1 开始"
          },
          {
            "name": "page_size",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "maximum": 100,
              "minimum": 1,
              "description": "每页数量",
              "default": 10,
              "title": "Page Size"
            },
            "description": "每页数量"
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_list_UserVO__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/users/{user_id}": {
      "get": {
        "tags": [
          "用户"
        ],
        "summary": "Get User",
        "description": "查询用户详情",
        "operationId": "get_user_users__user_id__get",
        "parameters": [
          {
            "name": "user_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "title": "User Id"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_UserVO_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/users": {
      "post": {
        "tags": [
          "用户"
        ],
        "summary": "Create User",
        "description": "创建用户",
        "operationId": "create_user_users_post",
        "requestBody": {
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/UserCreate"
              }
            }
          },
          "required": true
        },
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/menu/dishes": {
      "get": {
        "tags": [
          "菜品"
        ],
        "summary": "Get All Dishes",
        "description": "查询全部菜品",
        "operationId": "get_all_dishes_menu_dishes_get",
        "parameters": [
          {
            "name": "page",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "description": "页码，从 1 开始",
              "default": 1,
              "title": "Page"
            },
            "description": "页码，从 1 开始"
          },
          {
            "name": "page_size",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "maximum": 100,
              "minimum": 1,
              "description": "每页数量",
              "default": 10,
              "title": "Page Size"
            },
            "description": "每页数量"
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_list_DishVO__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      },
      "post": {
        "tags": [
          "菜品"
        ],
        "summary": "Create Dish",
        "description": "新增菜品",
        "operationId": "create_dish_menu_dishes_post",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/DishCreate"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/menu/dishes/{dish_id}": {
      "get": {
        "tags": [
          "菜品"
        ],
        "summary": "Get Dish",
        "description": "查询菜品详情",
        "operationId": "get_dish_menu_dishes__dish_id__get",
        "parameters": [
          {
            "name": "dish_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "title": "Dish Id"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_DishVO_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/orders/all": {
      "get": {
        "tags": [
          "订单"
        ],
        "summary": "Get All Orders",
        "description": "查询全部订单",
        "operationId": "get_all_orders_orders_all_get",
        "parameters": [
          {
            "name": "page",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "description": "页码，从 1 开始",
              "default": 1,
              "title": "Page"
            },
            "description": "页码，从 1 开始"
          },
          {
            "name": "page_size",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "maximum": 100,
              "minimum": 1,
              "description": "每页数量",
              "default": 10,
              "title": "Page Size"
            },
            "description": "每页数量"
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_list_OrderVO__"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/orders/{order_id}": {
      "get": {
        "tags": [
          "订单"
        ],
        "summary": "Get Order",
        "description": "查询订单详情",
        "operationId": "get_order_orders__order_id__get",
        "parameters": [
          {
            "name": "order_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "title": "Order Id"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_OrderVO_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/orders": {
      "post": {
        "tags": [
          "订单"
        ],
        "summary": "Create Order",
        "description": "创建订单",
        "operationId": "create_order_orders_post",
        "parameters": [
          {
            "name": "Authorization",
            "in": "header",
            "required": false,
            "schema": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "null"
                }
              ],
              "examples": {
                "demo": {
                  "value": "Bearer 1"
                }
              },
              "title": "Authorization"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "$ref": "#/components/schemas/OrderCreate"
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_int_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    },
    "/orders/{order_id}/cancel": {
      "post": {
        "tags": [
          "订单"
        ],
        "summary": "Cancel Order",
        "description": "取消订单",
        "operationId": "cancel_order_orders__order_id__cancel_post",
        "parameters": [
          {
            "name": "order_id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "integer",
              "title": "Order Id"
            }
          },
          {
            "name": "Authorization",
            "in": "header",
            "required": false,
            "schema": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "null"
                }
              ],
              "examples": {
                "demo": {
                  "value": "Bearer 1"
                }
              },
              "title": "Authorization"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful Response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/BaseResp_OrderVO_"
                }
              }
            }
          },
          "422": {
            "description": "Validation Error",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/HTTPValidationError"
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "BaseResp_DishVO_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/DishVO"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "type": "object",
        "title": "BaseResp[DishVO]"
      },
      "BaseResp_OrderVO_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/OrderVO"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "type": "object",
        "title": "BaseResp[OrderVO]"
      },
      "BaseResp_UserVO_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/UserVO"
              },
              {
                "type": "null"
              }
            ]
          }
        },
        "type": "object",
        "title": "BaseResp[UserVO]"
      },
      "BaseResp_int_": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "type": "integer"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[int]"
      },
      "BaseResp_list_DishVO__": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "items": {
                  "$ref": "#/components/schemas/DishVO"
                },
                "type": "array"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[list[DishVO]]"
      },
      "BaseResp_list_OrderVO__": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "items": {
                  "$ref": "#/components/schemas/OrderVO"
                },
                "type": "array"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[list[OrderVO]]"
      },
      "BaseResp_list_UserVO__": {
        "properties": {
          "code": {
            "type": "integer",
            "title": "Code",
            "default": 200
          },
          "msg": {
            "type": "string",
            "title": "Msg",
            "default": "请求成功"
          },
          "data": {
            "anyOf": [
              {
                "items": {
                  "$ref": "#/components/schemas/UserVO"
                },
                "type": "array"
              },
              {
                "type": "null"
              }
            ],
            "title": "Data"
          }
        },
        "type": "object",
        "title": "BaseResp[list[UserVO]]"
      },
      "DishCreate": {
        "properties": {
          "name": {
            "type": "string",
            "maxLength": 50,
            "title": "Name"
          },
          "price": {
            "type": "integer",
            "exclusiveMinimum": 0,
            "title": "Price"
          },
          "stock": {
            "type": "integer",
            "minimum": 0,
            "title": "Stock"
          }
        },
        "type": "object",
        "required": [
          "name",
          "price",
          "stock"
        ],
        "title": "DishCreate"
      },
      "DishVO": {
        "properties": {
          "id": {
            "type": "integer",
            "title": "Id"
          },
          "name": {
            "type": "string",
            "title": "Name"
          },
          "price": {
            "type": "integer",
            "title": "Price"
          },
          "stock": {
            "type": "integer",
            "title": "Stock"
          }
        },
        "type": "object",
        "required": [
          "id",
          "name",
          "price",
          "stock"
        ],
        "title": "DishVO"
      },
      "HTTPValidationError": {
        "properties": {
          "detail": {
            "items": {
              "$ref": "#/components/schemas/ValidationError"
            },
            "type": "array",
            "title": "Detail"
          }
        },
        "type": "object",
        "title": "HTTPValidationError"
      },
      "OrderCreate": {
        "properties": {
          "user_id": {
            "type": "integer",
            "title": "User Id"
          },
          "dish_id": {
            "type": "integer",
            "title": "Dish Id"
          },
          "quantity": {
            "type": "integer",
            "exclusiveMinimum": 0,
            "title": "Quantity"
          }
        },
        "type": "object",
        "required": [
          "user_id",
          "dish_id",
          "quantity"
        ],
        "title": "OrderCreate"
      },
      "OrderVO": {
        "properties": {
          "id": {
            "type": "integer",
            "title": "Id"
          },
          "user_id": {
            "type": "integer",
            "title": "User Id"
          },
          "dish_id": {
            "type": "integer",
            "title": "Dish Id"
          },
          "quantity": {
            "type": "integer",
            "title": "Quantity"
          },
          "status": {
            "type": "string",
            "enum": [
              "created",
              "cancelled"
            ],
            "title": "Status"
          }
        },
        "type": "object",
        "required": [
          "id",
          "user_id",
          "dish_id",
          "quantity",
          "status"
        ],
        "title": "OrderVO"
      },
      "UserCreate": {
        "properties": {
          "name": {
            "type": "string",
            "maxLength": 20,
            "title": "Name"
          },
          "phone": {
            "type": "string",
            "title": "Phone"
          }
        },
        "type": "object",
        "required": [
          "name",
          "phone"
        ],
        "title": "UserCreate"
      },
      "UserVO": {
        "properties": {
          "id": {
            "type": "integer",
            "title": "Id"
          },
          "name": {
            "type": "string",
            "title": "Name"
          },
          "phone": {
            "type": "string",
            "title": "Phone"
          }
        },
        "type": "object",
        "required": [
          "id",
          "name",
          "phone"
        ],
        "title": "UserVO"
      },
      "ValidationError": {
        "properties": {
          "loc": {
            "items": {
              "anyOf": [
                {
                  "type": "string"
                },
                {
                  "type": "integer"
                }
              ]
            },
            "type": "array",
            "title": "Location"
          },
          "msg": {
            "type": "string",
            "title": "Message"
          },
          "type": {
            "type": "string",
            "title": "Error Type"
          },
          "input": {
            "title": "Input"
          },
          "ctx": {
            "type": "object",
            "title": "Context"
          }
        },
        "type": "object",
        "required": [
          "loc",
          "msg",
          "type"
        ],
        "title": "ValidationError"
      }
    }
  }
}
```

#### `website/examples/subapp/files.json`

- 状态：新增，改动 +25 / -0

```json
{
  "name": "subapp_demo",
  "files": [
    {
      "path": "app1/controller.py",
      "content": "from fastapi_boot.core import Controller, Get\n\n\n@Controller('/user')\nclass UserController:\n    @Get()\n    def fn(self):\n        return 'app1'\n"
    },
    {
      "path": "app1/main.py",
      "content": "from fastapi_boot.core import provide_app\nfrom app1.controller import UserController\n\napp = provide_app(controllers=[UserController])\n"
    },
    {
      "path": "app2/controller.py",
      "content": "from fastapi_boot.core import Controller, Get\n\n\n@Controller('/order')\nclass OrderController:\n    @Get()\n    def fn(self):\n        return 'app2'\n"
    },
    {
      "path": "app2/main.py",
      "content": "from fastapi_boot.core import provide_app\nfrom app2.controller import OrderController\n\napp = provide_app(controllers=[OrderController])\n"
    },
    {
      "path": "main.py",
      "content": "import uvicorn\nfrom fastapi import FastAPI\n\nfrom app1.main import app as app1\nfrom app2.main import app as app2\n\napp = FastAPI()\napp.mount('/app1', app1)\napp.mount('/app2', app2)\n\nif __name__ == '__main__':\n    uvicorn.run('main:app', reload=True)\n"
    }
  ]
}
```

#### `website/examples/tortoise/files.json`

- 状态：新增，改动 +37 / -0

```json
{
  "name": "tortoise_demo",
  "files": [
    {
      "path": "main.py",
      "content": "from contextlib import asynccontextmanager\n\nimport uvicorn\nfrom fastapi import FastAPI\nfrom tortoise.contrib.fastapi import RegisterTortoise\n\nfrom fastapi_boot.core import provide_app\nfrom src.config import TortoiseConfig\nfrom src.controller import UserController\n\n_register = RegisterTortoise(\n    db_url=TortoiseConfig.db_url,\n    modules={'models': TortoiseConfig.modules},\n    generate_schemas=True,\n)\n\n\n@asynccontextmanager\nasync def lifespan(_: FastAPI):\n    async with _register:\n        yield\n\n\napp = provide_app(FastAPI(lifespan=lifespan), controllers=[UserController])\n\nif __name__ == '__main__':\n    uvicorn.run('main:app', reload=True)\n"
    },
    {
      "path": "src/__init__.py",
      "content": "# 示例源码包\n"
    },
    {
      "path": "src/config.py",
      "content": "from typing import Final\n\n\nclass TortoiseConfig:\n    db_url: Final[str] = 'sqlite://db.sqlite3'\n    modules: Final[list[str]] = ['src.model']\n"
    },
    {
      "path": "src/controller.py",
      "content": "from fastapi_boot.core import Controller, Get, Post\nfrom src.schema import UserDTO, UserVO\nfrom src.service import UserService\n\n\n@Controller('/user')\nclass UserController:\n    service: UserService\n\n    # 静态路径写在动态路径之前\n    @Get('/adults')\n    async def adults(self) -> list[UserVO]:\n        return await self.service.older_than(18)\n\n    @Get('/{user_id}')\n    async def get_user(self, user_id: int) -> UserVO:\n        return await self.service.get_by_id(user_id)\n\n    @Post()\n    async def create(self, dto: UserDTO) -> int:\n        return await self.service.create(dto)\n"
    },
    {
      "path": "src/dao.py",
      "content": "from fastapi_boot.core import Injectable\nfrom fastapi_boot.tortoise_utils import Delete, Insert, Select, Update\nfrom src.model import User\nfrom src.schema import UserDTO, UserVO\n\n# 三种写法都在本文件：\n#   写法一：装饰 DAO 方法，见下方 UserDao 的装饰方法（配合 @Injectable 注入到 Service，推荐）\n#   写法二：顶层函数装饰器，见下方 query_older_than（普通函数同样可用，只是没有 self）\n#   写法三：直接调用（非装饰器），见下方 UserDao.find_by_name\n\n\n# 写法二：顶层函数装饰器\n@Select('select * from {table} where age>{age}').fill(table=User.Meta.table)\nasync def query_older_than(age: int) -> list[UserVO]: ...\n\n\n# 写法一：装饰 DAO 方法\n@Injectable\nclass UserDao:\n    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)\n    async def get_by_id(self, id: int) -> UserVO: ...\n\n    @Select('select * from {table} where age>{age}').fill(table=User.Meta.table)\n    async def older_than(self, age: int) -> list[UserVO]: ...\n\n    @Insert('insert into {table} (name, age) values ({dto.name}, {dto.age})').fill(\n        table=User.Meta.table\n    )\n    async def create(self, dto: UserDTO) -> int: ...\n\n    @Update('update {table} set age={dto.age} where name={dto.name}').fill(\n        table=User.Meta.table\n    )\n    async def update_age(self, dto: UserDTO) -> int: ...\n\n    @Delete('delete from {table} where name={name}').fill(table=User.Meta.table)\n    async def delete_by_name(self, name: str) -> int: ...\n\n    # 写法三：直接调用（非装饰器），execute(期望类型, 参数...)\n    async def find_by_name(self, name: str) -> UserVO:\n        return await (\n            Select('select * from {table} where name={name}')\n            .fill(table=User.Meta.table)\n            .execute(UserVO, name=name)\n        )\n"
    },
    {
      "path": "src/model.py",
      "content": "from tortoise import Model, fields\n\n\nclass User(Model):\n    id = fields.IntField(primary_key=True, generated=True)\n    name = fields.CharField(max_length=20)\n    age = fields.IntField()\n\n    class Meta:\n        table = 'user'\n"
    },
    {
      "path": "src/schema.py",
      "content": "from pydantic import BaseModel\n\n\nclass UserVO(BaseModel):\n    id: int\n    name: str\n    age: int\n\n\nclass UserDTO(BaseModel):\n    name: str\n    age: int\n"
    },
    {
      "path": "src/service.py",
      "content": "from fastapi_boot.core import Injectable\nfrom src.dao import UserDao\nfrom src.schema import UserDTO, UserVO\n\n\n@Injectable\nclass UserService:\n    dao: UserDao\n\n    async def get_by_id(self, id: int) -> UserVO:\n        return await self.dao.get_by_id(id)\n\n    async def older_than(self, age: int) -> list[UserVO]:\n        return await self.dao.older_than(age)\n\n    async def create(self, dto: UserDTO) -> int:\n        return await self.dao.create(dto)\n"
    }
  ]
}
```

#### `website/package-lock.json`

- 状态：修改（依赖锁文件，仅贴 diff），改动 +11 / -0

```diff
diff --git a/website/package-lock.json b/website/package-lock.json
index cefdb78..35ced89 100644
--- a/website/package-lock.json
+++ b/website/package-lock.json
@@ -9,6 +9,7 @@
       "version": "0.1.0",
       "devDependencies": {
         "@types/node": "^22.10.0",
+        "@types/react-dom": "^19.3.0",
         "rspress": "^1.0.0",
         "typescript": "^5.6.0"
       }
@@ -1690,6 +1691,16 @@
         "csstype": "^3.2.2"
       }
     },
+    "node_modules/@types/react-dom": {
+      "version": "19.3.0",
+      "resolved": "https://bnpm.byted.org/@types/react-dom/-/react-dom-19.3.0.tgz",
+      "integrity": "sha512-ZI7bU42mZXXKHn/qNLEw2IrbiINU7X5+vfgdixBHkCNpYWXjKgfQ/P+uyGb5CjOLB9UcnTeg3rylQtV2hym44Q==",
+      "dev": true,
+      "license": "MIT",
+      "peerDependencies": {
+        "@types/react": "^19.3.0"
+      }
+    },
     "node_modules/@types/unist": {
       "version": "3.0.3",
       "resolved": "https://registry.npmjs.org/@types/unist/-/unist-3.0.3.tgz",
```

#### `website/package.json`

- 状态：修改，改动 +4 / -1

```json
{
  "name": "fastapi-boot-site",
  "version": "0.1.0",
  "private": true,
  "description": "FastAPI Boot 官方文档",
  "scripts": {
    "predev": "node scripts/sync-examples.mjs",
    "dev": "rspress dev",
    "prebuild": "node scripts/sync-examples.mjs",
    "build": "rspress build",
    "preview": "rspress preview"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "@types/react-dom": "^19.3.0",
    "rspress": "^1.0.0",
    "typescript": "^5.6.0"
  }
}
```

#### `website/pnpm-lock.yaml`

- 状态：修改（依赖锁文件，仅贴 diff），改动 +12 / -0

```diff
diff --git a/website/pnpm-lock.yaml b/website/pnpm-lock.yaml
index 3e5e23d..2ce21bf 100644
--- a/website/pnpm-lock.yaml
+++ b/website/pnpm-lock.yaml
@@ -11,6 +11,9 @@ importers:
       '@types/node':
         specifier: ^22.10.0
         version: 22.20.8
+      '@types/react-dom':
+        specifier: ^19.3.0
+        version: 19.3.0(@types/react@19.3.4)
       rspress:
         specifier: ^1.0.0
         version: 1.47.2(webpack@5.114.4)
@@ -498,6 +501,11 @@ packages:
   '@types/node@22.20.8':
     resolution: {integrity: sha512-HIbu2jGjtyPQptTmB/D/rtGXwdz5ZRxQ9AkMJCT/t7jNNg/+91X+pOBGV9/PC1Qt78QXrnptUfkssoDQyWgsAA==}
 
+  '@types/react-dom@19.3.0':
+    resolution: {integrity: sha512-ZI7bU42mZXXKHn/qNLEw2IrbiINU7X5+vfgdixBHkCNpYWXjKgfQ/P+uyGb5CjOLB9UcnTeg3rylQtV2hym44Q==}
+    peerDependencies:
+      '@types/react': ^19.3.0
+
   '@types/react@19.3.4':
     resolution: {integrity: sha512-T+yZThgNTZ3fbdj82vUZZMO8JtHd6YiHXHhd65LkIyi8wrWmc3rMXgQsFM0M7AqNqkr+A0Yvvg9+Do6MlK5GbA==}
 
@@ -2350,6 +2358,10 @@ snapshots:
     dependencies:
       undici-types: 6.21.0
 
+  '@types/react-dom@19.3.0(@types/react@19.3.4)':
+    dependencies:
+      '@types/react': 19.3.4
+
   '@types/react@19.3.4':
     dependencies:
       csstype: 3.2.4
```

#### `website/rspress.config.ts`

- 状态：修改，改动 +144 / -2

```typescript
import path from 'node:path';
import { defineConfig } from 'rspress/config';

const GITHUB_DOCS_URL =
  'https://github.com/hfdy0935/fastapi-boot/tree/main/website/docs';

// 友链为外部站点，名称无需翻译
const friendLinks = [
  { text: 'FastAPI', link: 'https://fastapi.tiangolo.com/' },
  { text: 'Pydantic', link: 'https://docs.pydantic.dev/' },
  { text: 'Tortoise ORM', link: 'https://tortoise.github.io/' },
  { text: 'FastMCP', link: 'https://gofastmcp.com/' },
];

export default defineConfig({
  root: 'docs',
  // GitHub Pages 项目站点地址：https://hfdy0935.github.io/fastapi-boot/
  base: '/fastapi-boot/',
  title: 'FastAPI Boot',
  // description 按语言配置在 themeConfig.locales 中（顶层全局 description 会覆盖 locale 文案）
  // 默认语言为简体中文，其路由不带语言前缀
  lang: 'zh',
  // 站点级语言列表，驱动顶部语言切换器
  locales: [
    {
      lang: 'zh',
      label: '简体中文',
      title: 'FastAPI Boot',
      description: '简单易用、功能强大的 FastAPI 工具库',
    },
    {
      lang: 'en',
      label: 'English',
      title: 'FastAPI Boot',
      description: 'A simple, powerful FastAPI toolkit',
    },
  ],
  globalStyles: path.join(__dirname, 'styles/global.css'),
  icon: '/favicon.svg',
  themeConfig: {
    logo: '/favicon.svg',
    logoText: 'FastAPI Boot',
    // 主题级多语言：顶部导航、侧边栏与 UI 文案
    locales: [
      {
        lang: 'zh',
        label: '简体中文',
        description: '简单易用、功能强大的 FastAPI 工具库',
        outlineTitle: '本页目录',
        lastUpdatedText: '最后更新',
        prevPageText: '上一页',
        nextPageText: '下一页',
        sourceCodeText: '源代码',
        searchPlaceholderText: '搜索文档',
        searchNoResultsText: '未找到相关结果',
        searchSuggestedQueryText: '建议搜索',
        editLink: {
          docRepoBaseUrl: GITHUB_DOCS_URL,
          text: '在 GitHub 上编辑此页',
        },
        nav: [
          {
            text: '教程',
            link: '/guide/',
            activeMatch: '/guide/',
          },
          {
            text: '示例项目',
            link: '/examples/',
            activeMatch: '/examples/',
          },
          {
            text: '所有 API',
            link: '/api/',
            activeMatch: '/api/',
          },
          {
            text: '发布记录',
            link: '/release-notes/',
            activeMatch: '/release-notes/',
          },
          {
            text: '友链',
            items: friendLinks,
          },
        ],
        sidebar: {
          '/guide/': [
            {
              text: '教程',
              items: [
                { text: '快速开始', link: '/guide/' },
                { text: '路由与视图', link: '/guide/routing' },
                { text: '依赖注入', link: '/guide/dependency-injection' },
                { text: '公共依赖', link: '/guide/common-dependency' },
                { text: '中间件', link: '/guide/middleware' },
                { text: '子应用', link: '/guide/subapp' },
                { text: 'MCP 工具', link: '/guide/mcp' },
                { text: 'Tortoise 工具', link: '/guide/tortoise' },
              ],
            },
          ],
          '/examples/': [
            {
              text: '示例项目',
              items: [
                { text: '功能示例', link: '/examples/' },
                { text: '项目组织方式', link: '/examples/project-structure' },
              ],
            },
          ],
          '/api/': [
            {
              text: '总览',
              items: [{ text: '所有 API', link: '/api/' }],
            },
            {
              text: '应用',
              items: [{ text: 'provide_app', link: '/api/application/provide-app' }],
            },
            {
              text: '控制器',
              items: [
                { text: 'Controller', link: '/api/controller/controller' },
                { text: 'Prefix', link: '/api/controller/prefix' },
              ],
            },
            {
              text: '路由',
              items: [
                { text: '通用参数', link: '/api/routing/common-parameters' },
                { text: 'Req', link: '/api/routing/req' },
                { text: 'Get', link: '/api/routing/get' },
                { text: 'Post', link: '/api/routing/post' },
                { text: 'Put', link: '/api/routing/put' },
                { text: 'Delete', link: '/api/routing/delete' },
                { text: 'Head', link: '/api/routing/head' },
                { text: 'Patch', link: '/api/routing/patch' },
                { text: 'Trace', link: '/api/routing/trace' },
                { text: 'Options', link: '/api/routing/options' },
                { text: 'WebSocket（WS）', link: '/api/routing/websocket' },
              ],
            },
            {
              text: '依赖注入',
              items: [
                { text: 'Injectable', link: '/api/di/injectable' },
                { text: 'Bean', link: '/api/di/bean' },
                { text: 'inject', link: '/api/di/inject' },
                { text: 'use_dep', link: '/api/di/use-dep' },
              ],
            },
            {
              text: '中间件',
              items: [
                { text: 'use_http_middleware', link: '/api/middleware/http' },
                { text: 'use_ws_middleware', link: '/api/middleware/ws' },
              ],
            },
            {
              text: 'MCP',
              items: [{ text: 'MCPTool', link: '/api/mcp/mcp-tool' }],
            },
            {
              text: 'Tortoise 工具',
              items: [
                { text: 'Sql', link: '/api/tortoise/sql' },
                { text: 'Select', link: '/api/tortoise/select' },
                { text: 'Insert', link: '/api/tortoise/insert' },
                { text: 'Update', link: '/api/tortoise/update' },
                { text: 'Delete', link: '/api/tortoise/delete' },
              ],
            },
          ],
          '/release-notes/': [
            {
              text: '发布记录',
              items: [{ text: '发布记录', link: '/release-notes/' }],
            },
          ],
        },
      },
      {
        lang: 'en',
        label: 'English',
        description: 'A simple, powerful FastAPI toolkit',
        outlineTitle: 'On this page',
        lastUpdatedText: 'Last updated',
        prevPageText: 'Previous',
        nextPageText: 'Next',
        sourceCodeText: 'Source code',
        searchPlaceholderText: 'Search docs',
        searchNoResultsText: 'No results found',
        searchSuggestedQueryText: 'Suggested queries',
        editLink: {
          docRepoBaseUrl: GITHUB_DOCS_URL,
          text: 'Edit this page on GitHub',
        },
        nav: [
          {
            text: 'Guides',
            link: '/en/guide/',
            activeMatch: '/en/guide/',
          },
          {
            text: 'Examples',
            link: '/en/examples/',
            activeMatch: '/en/examples/',
          },
          {
            text: 'API',
            link: '/en/api/',
            activeMatch: '/en/api/',
          },
          {
            text: 'Release Notes',
            link: '/en/release-notes/',
            activeMatch: '/en/release-notes/',
          },
          {
            text: 'Links',
            items: friendLinks,
          },
        ],
        sidebar: {
          '/en/guide/': [
            {
              text: 'Guide',
              items: [
                { text: 'Getting Started', link: '/en/guide/' },
                { text: 'Routing & Views', link: '/en/guide/routing' },
                { text: 'Dependency Injection', link: '/en/guide/dependency-injection' },
                { text: 'Common Dependencies', link: '/en/guide/common-dependency' },
                { text: 'Middleware', link: '/en/guide/middleware' },
                { text: 'Sub-applications', link: '/en/guide/subapp' },
                { text: 'MCP Tools', link: '/en/guide/mcp' },
                { text: 'Tortoise Helpers', link: '/en/guide/tortoise' },
              ],
            },
          ],
          '/en/examples/': [
            {
              text: 'Examples',
              items: [
                { text: 'Feature Demo', link: '/en/examples/' },
                { text: 'Project Structure', link: '/en/examples/project-structure' },
              ],
            },
          ],
          '/en/api/': [
            {
              text: 'Overview',
              items: [{ text: 'All API', link: '/en/api/' }],
            },
            {
              text: 'App',
              items: [{ text: 'provide_app', link: '/en/api/application/provide-app' }],
            },
            {
              text: 'Controller',
              items: [
                { text: 'Controller', link: '/en/api/controller/controller' },
                { text: 'Prefix', link: '/en/api/controller/prefix' },
              ],
            },
            {
              text: 'Routing',
              items: [
                { text: 'Common Parameters', link: '/en/api/routing/common-parameters' },
                { text: 'Req', link: '/en/api/routing/req' },
                { text: 'Get', link: '/en/api/routing/get' },
                { text: 'Post', link: '/en/api/routing/post' },
                { text: 'Put', link: '/en/api/routing/put' },
                { text: 'Delete', link: '/en/api/routing/delete' },
                { text: 'Head', link: '/en/api/routing/head' },
                { text: 'Patch', link: '/en/api/routing/patch' },
                { text: 'Trace', link: '/en/api/routing/trace' },
                { text: 'Options', link: '/en/api/routing/options' },
                { text: 'WebSocket (WS)', link: '/en/api/routing/websocket' },
              ],
            },
            {
              text: 'Dependency Injection',
              items: [
                { text: 'Injectable', link: '/en/api/di/injectable' },
                { text: 'Bean', link: '/en/api/di/bean' },
                { text: 'inject', link: '/en/api/di/inject' },
                { text: 'use_dep', link: '/en/api/di/use-dep' },
              ],
            },
            {
              text: 'Middleware',
              items: [
                { text: 'use_http_middleware', link: '/en/api/middleware/http' },
                { text: 'use_ws_middleware', link: '/en/api/middleware/ws' },
              ],
            },
            {
              text: 'MCP',
              items: [{ text: 'MCPTool', link: '/en/api/mcp/mcp-tool' }],
            },
            {
              text: 'Tortoise Helpers',
              items: [
                { text: 'Sql', link: '/en/api/tortoise/sql' },
                { text: 'Select', link: '/en/api/tortoise/select' },
                { text: 'Insert', link: '/en/api/tortoise/insert' },
                { text: 'Update', link: '/en/api/tortoise/update' },
                { text: 'Delete', link: '/en/api/tortoise/delete' },
              ],
            },
          ],
          '/en/release-notes/': [
            {
              text: 'Release Notes',
              items: [{ text: 'Release Notes', link: '/en/release-notes/' }],
            },
          ],
        },
      },
    ],
    socialLinks: [
      {
        icon: 'github',
        mode: 'link',
        content: 'https://github.com/hfdy0935/fastapi-boot',
      },
    ],
    // 关闭首次访问按浏览器语言自动跳转：/ 固定中文、/en 固定英文，仅通过语言切换器切换
    localeRedirect: 'never',
    lastUpdated: true,
    outline: { level: [2, 3] },
    footer: {
      message: 'MIT Licensed | Copyright © 2024-present hfdy',
    },
  },
});
```

#### `website/scripts/sync-examples.mjs`

- 状态：新增，改动 +117 / -0

```javascript
// 把示例项目源码同步为网站快照，并刷新调试面板使用的 OpenAPI 快照。
// 由 package.json 的 predev / prebuild 自动执行，也可手动：node scripts/sync-examples.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, '../examples');

const PROJECTS = [
  {
    name: 'test_project',
    src: 'tests/src/test_project',
    out: 'feature/files.json',
    // 文件树路径与代码中的 import 保持一致（从 tests/ 运行目录起算）
    prefix: 'src/test_project',
    // 示例项目的统一启动入口（tests/main.py），与 src 并列显示在文件树顶层
    extra: [{ path: 'main.py', src: 'tests/main.py' }],
  },
  {
    name: 'order_system',
    src: 'tests/src/order_system',
    out: 'order/files.json',
    prefix: 'src/order_system',
    // 点餐系统自己的启动入口，以顶层 main.py 显示（与功能示例结构一致）
    skip: ['main.py'],
    extra: [{ path: 'main.py', src: 'tests/src/order_system/main.py' }],
  },
  {
    name: 'subapp_demo',
    src: 'tests/src/subapp_demo',
    out: 'subapp/files.json',
    prefix: '',
  },
  {
    name: 'tortoise_demo',
    src: 'tests/src/tortoise_demo',
    out: 'tortoise/files.json',
    prefix: '',
  },
];

function walk(dir, rel = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name.startsWith('.')) continue;
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, relPath));
    } else if (entry.name.endsWith('.py')) {
      out.push({ path: relPath, content: readFileSync(full, 'utf8') });
    }
  }
  return out;
}

for (const project of PROJECTS) {
  const extra = (project.extra ?? []).map((e) => ({
    path: e.path,
    content: readFileSync(path.resolve(ROOT, e.src), 'utf8'),
  }));
  const files = [
    ...walk(path.resolve(ROOT, project.src))
      .filter((f) => !(project.skip ?? []).includes(f.path))
      .map((f) => ({
        ...f,
        path: project.prefix ? `${project.prefix}/${f.path}` : f.path,
      })),
    ...extra,
  ].sort((a, b) => a.path.localeCompare(b.path));
  const out = path.join(OUT_DIR, project.out);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ name: project.name, files }, null, 2));
  console.log(
    `[sync-examples] ${files.length} files -> ${path.relative(process.cwd(), out)}`,
  );
}

// 若示例服务正在运行，顺带刷新调试面板使用的 OpenAPI 快照；
// 服务未启动时静默跳过，保留仓库内已提交的内置快照。
const OPENAPI_BASE = process.env.EXAMPLE_BASE_URL || 'http://127.0.0.1:8000';
const ORDER_BASE = process.env.ORDER_BASE_URL || 'http://127.0.0.1:8001';

async function refreshSpec(name, url, out) {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const spec = await res.json();
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
    console.log(
      `[sync-examples] ${path.relative(OUT_DIR, out)} refreshed from ${url}`,
    );
  } catch {
    /* server not running: keep the committed snapshot */
  }
}

await Promise.all([
  refreshSpec(
    'app1',
    `${OPENAPI_BASE}/app1/openapi.json`,
    path.join(OUT_DIR, 'feature/openapi/app1.json'),
  ),
  refreshSpec(
    'app2',
    `${OPENAPI_BASE}/app2/openapi.json`,
    path.join(OUT_DIR, 'feature/openapi/app2.json'),
  ),
  refreshSpec(
    'order',
    `${ORDER_BASE}/openapi.json`,
    path.join(OUT_DIR, 'order/openapi/order.json'),
  ),
]);
```

#### `website/styles/examples.css`

- 状态：新增，改动 +1752 / -0

```css
/* 示例项目浏览器：左侧目录树 + 右侧代码预览 */

/* 三栏（目录/代码/调试面板）需要更宽的文档容器，覆盖 Rspress 默认 992px 上限 */
.rspress-doc:has(.eb) {
  max-width: none;
}

.eb {
  /* 亮色（跟随站点默认主题） */
  --eb-gold: #b08a1e;
  --eb-gold-soft: rgba(176, 138, 30, 0.12);
  --eb-bg: #ffffff;
  --eb-bg-tree: #f6f7f9;
  --eb-bg-bar: #f1f2f5;
  --eb-bg-editor: #ffffff;
  --eb-bg-card: #f7f8fa;
  --eb-border: #e2e5ea;
  --eb-card-border: #e3e5e8;
  --eb-text: #1f2329;
  --eb-muted: #6b7280;
  --eb-faint: #9aa0aa;
  --eb-code-text: #24292f;
  --eb-selection: #add6ff;
  --eb-target-bg: rgba(255, 193, 7, 0.16);
  --eb-input-bg: #ffffff;
  --eb-input-border: #d0d3d9;
  --eb-hover: #e8eaee;
  --eb-field-name: #0550ae;
  --eb-guide: rgba(31, 35, 41, 0.12);
  --eb-accent: #0e639c;
  --eb-accent-hover: #1177bb;
  --eb-auth: #0e639c;
  --eb-auth-soft: rgba(14, 99, 156, 0.12);
  --eb-ok: #1a7f37;
  --eb-ok-bg: rgba(26, 127, 55, 0.12);
  --eb-bad: #cf222e;
  --eb-bad-bg: rgba(207, 34, 46, 0.1);
  --eb-danger-text: #a31515;
  --eb-done: #2e7d32;
  --eb-done-border: rgba(46, 125, 50, 0.45);
  --eb-scroll-thumb: #c6cad2;
  --eb-shadow: 0 18px 40px rgba(31, 35, 41, 0.1);

  /* 代码 token：VSCode Light+ */
  --tok-comment: #008000;
  --tok-string: #a31515;
  --tok-control: #af00db;
  --tok-keyword: #0000ff;
  --tok-fn: #795e26;
  --tok-class: #267f99;
  --tok-decorator: #795e26;
  --tok-number: #098658;
  --tok-variable: #001080;

  --eb-font: "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;

  /* 左右栏固定宽度：目录 260px，右侧接口调试 340px（不再支持拖拽调整） */
  --eb-tree-w: 260px;
  --eb-debug-w: 340px;
  /* 代码区工具条与调试面板头部共用高度，保证两个灰色条上下边缘齐平 */
  --eb-head-h: 48px;

  display: grid;
  grid-template-columns: var(--eb-tree-w) minmax(0, 1fr) var(--eb-debug-w);
  /* 兜底高度：宽屏下 ExampleBrowser 会按视口剩余高度以内联样式覆盖，撑满屏幕 */
  height: 660px;
  margin: 1.25rem 0 2rem;
  border: 1px solid var(--eb-border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--eb-bg);
  color: var(--eb-text);
  box-shadow: var(--eb-shadow);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

/* 暗色：跟随 Rspress 的 html.dark（含手动切换与 auto 跟随系统） */
html.dark .eb {
  --eb-gold: #d4af37;
  --eb-gold-soft: rgba(212, 175, 55, 0.14);
  --eb-bg: #15151c;
  --eb-bg-tree: #111117;
  --eb-bg-bar: #1a1a23;
  --eb-bg-editor: #1f1f1f;
  --eb-bg-card: #252526;
  --eb-border: #2a2a35;
  --eb-card-border: #2d2d30;
  --eb-text: #d7d7e0;
  --eb-muted: #8b8b9c;
  --eb-faint: #858585;
  --eb-code-text: #d4d4d4;
  --eb-selection: #264f78;
  --eb-target-bg: rgba(255, 193, 7, 0.12);
  --eb-input-bg: #3c3c3c;
  --eb-input-border: #3c3c3c;
  --eb-hover: #4a4a4d;
  --eb-field-name: #9cdcfe;
  --eb-guide: rgba(255, 255, 255, 0.08);
  --eb-accent: #0e639c;
  --eb-accent-hover: #1177bb;
  --eb-auth: #4aa8e0;
  --eb-auth-soft: rgba(74, 168, 224, 0.16);
  --eb-ok: #49cc90;
  --eb-ok-bg: rgba(73, 204, 144, 0.14);
  --eb-bad: #f48771;
  --eb-bad-bg: rgba(244, 135, 113, 0.14);
  --eb-danger-text: #ce9178;
  --eb-done: #98c379;
  --eb-done-border: rgba(152, 195, 121, 0.5);
  --eb-scroll-thumb: #4a4a4d;
  --eb-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);

  /* 代码 token：VSCode Dark+ */
  --tok-comment: #6a9955;
  --tok-string: #ce9178;
  --tok-control: #c586c0;
  --tok-keyword: #569cd6;
  --tok-fn: #dcdcaa;
  --tok-class: #4ec9b0;
  --tok-decorator: #dcdcaa;
  --tok-number: #b5cea8;
  --tok-variable: #9cdcfe;
}

/* 目录开关：宽屏折叠常驻目录列，窄屏唤出悬浮抽屉，始终保留入口 */
.eb-tree-toggle {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--eb-border);
  border-radius: 7px;
  background: transparent;
  color: var(--eb-muted);
  cursor: pointer;
}

.eb-tree-toggle:hover,
.eb-tree-toggle.is-open {
  border-color: var(--eb-gold);
  color: var(--eb-gold);
}

.eb-tree-toggle svg {
  width: 14px;
  height: 14px;
}

/* 窄屏抽屉遮罩：宽屏不渲染 */
.eb-tree-backdrop {
  display: none;
}

.eb-tree {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--eb-bg-tree);
}

.eb-tree-head {
  flex: none;
  padding: 12px 16px 8px 12px;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--eb-muted);
}

.eb-tree-scroll {
  flex: 1;
  overflow: auto;
  padding: 4px 6px 12px;
}

.eb-node {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  padding: 5px 6px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--eb-text);
  font-family: var(--eb-font);
  font-size: 12.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}

.eb-node:hover {
  background: var(--eb-hover);
}

.eb-node:hover .eb-chevron {
  color: var(--eb-text);
}

.eb-node.is-active {
  background: var(--eb-gold-soft);
  color: var(--eb-gold);
}

.eb-node .eb-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.eb-chevron {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--eb-muted);
  transition: transform 0.22s cubic-bezier(0.2, 0.7, 0.3, 1);
}

.eb-chevron.is-open {
  transform: rotate(90deg);
}

.eb-chevron-spacer {
  flex: none;
  width: 12px;
}

/* 目录树折叠动画：grid 行高 0fr ↔ 1fr，内容淡入并隐藏不可见元素 */
.eb-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.26s cubic-bezier(0.22, 0.8, 0.28, 1);
}

.eb-collapse.is-open {
  grid-template-rows: 1fr;
}

.eb-collapse > .eb-collapse-inner {
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.2s ease,
    visibility 0s linear 0.26s;
}

.eb-collapse.is-open > .eb-collapse-inner {
  opacity: 1;
  visibility: visible;
  transition:
    opacity 0.2s ease 0.04s,
    visibility 0s;
}

.eb-icon {
  flex: none;
  width: 15px;
  height: 15px;
}

.eb-icon-folder path {
  fill: #d2a52e;
  fill-opacity: 1;
}

html.dark .eb-icon-folder path {
  fill: #e8c860;
}

.eb-children {
  margin-left: 4px;
  padding-left: 3px;
  border-left: 1px dashed var(--eb-guide);
}

.eb-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.eb-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  height: var(--eb-head-h);
  padding: 0 16px;
  border-bottom: 1px solid var(--eb-border);
  background: var(--eb-bg-bar);
}

.eb-path-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
}

.eb-path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--eb-font);
  font-size: 12.5px;
  color: var(--eb-gold);
}

.eb-path-copy {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--eb-faint);
  cursor: pointer;
  /* 字体墨迹中心比行盒中心低约 1px，微调图标与文件名视觉对齐 */
  transform: translateY(1px);
  transition:
    color 0.15s ease,
    background 0.15s ease;
}

.eb-path-copy:hover {
  color: var(--eb-gold);
  background: var(--eb-hover);
}

.eb-path-copy.is-done {
  color: var(--eb-done);
}

.eb-path-copy svg {
  width: 13px;
  height: 13px;
}

.eb-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.eb-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border: 1px solid var(--eb-border);
  border-radius: 7px;
  background: transparent;
  color: var(--eb-muted);
  font-size: 11.5px;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
}

.eb-btn:hover {
  border-color: var(--eb-gold);
  color: var(--eb-gold);
}

.eb-btn.is-done {
  border-color: var(--eb-done-border);
  color: var(--eb-done);
}

/* 右侧接口调试面板开关：展开时金色高亮，收起后仍是恢复入口 */
.eb-debug-toggle .eb-debug-icon {
  width: 13px;
  height: 13px;
}

.eb-debug-toggle.is-active {
  border-color: var(--eb-gold);
  color: var(--eb-gold);
}

.eb-code-scroll {
  flex: 1;
  display: flex;
  min-height: 0;
  overflow: auto;
  padding: 14px 0;
  background: var(--eb-bg-editor);
}

.eb-gutter {
  flex: none;
  position: sticky;
  left: 0;
  padding: 0 14px 0 16px;
  text-align: right;
  color: var(--eb-faint);
  user-select: none;
  background: var(--eb-bg-editor);
  font-family: var(--eb-font);
  font-size: 12.5px;
  line-height: 1.7;
}

.eb-gutter span {
  display: block;
}

.eb-gutter span.is-target {
  color: var(--eb-gold);
  font-weight: 600;
}

.eb-code {
  margin: 0;
  padding: 0 20px 0 14px;
  font-family: var(--eb-font);
  font-size: 12.5px;
  line-height: 1.7;
  tab-size: 4;
  white-space: pre;
}

.eb-code-line {
  display: block;
}

.eb-code-line.is-target {
  background: var(--eb-target-bg);
}

.eb-code code {
  font-family: inherit;
  color: var(--eb-code-text);
}

.eb-code ::selection {
  background: var(--eb-selection);
}

/* 代码 token 配色随主题变量切换（Dark+ / Light+） */
.tok-comment {
  color: var(--tok-comment);
}
.tok-string {
  color: var(--tok-string);
}
.tok-control {
  color: var(--tok-control);
}
.tok-keyword {
  color: var(--tok-keyword);
}
.tok-fn {
  color: var(--tok-fn);
}
.tok-class {
  color: var(--tok-class);
}
.tok-decorator {
  color: var(--tok-decorator);
}
.tok-number {
  color: var(--tok-number);
}
.tok-variable {
  color: var(--tok-variable);
}

/* 统一滚动条，随主题切换 */
.eb-tree-scroll,
.eb-code-scroll,
.ed-body,
.ed-response-body {
  scrollbar-width: thin;
  scrollbar-color: var(--eb-scroll-thumb) transparent;
}

.eb-tree-scroll::-webkit-scrollbar,
.eb-code-scroll::-webkit-scrollbar,
.ed-body::-webkit-scrollbar,
.ed-response-body::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.eb-tree-scroll::-webkit-scrollbar-thumb,
.eb-code-scroll::-webkit-scrollbar-thumb,
.ed-body::-webkit-scrollbar-thumb,
.ed-response-body::-webkit-scrollbar-thumb {
  background: var(--eb-scroll-thumb);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}

.eb-tree-scroll::-webkit-scrollbar-track,
.eb-code-scroll::-webkit-scrollbar-track,
.ed-body::-webkit-scrollbar-track,
.ed-response-body::-webkit-scrollbar-track {
  background: transparent;
}

.eb-empty {
  padding: 40px;
  text-align: center;
  color: var(--eb-muted);
  font-size: 13px;
}

/* ===== 右侧内置 API 调试面板（手写控件，配色跟随站点明暗主题） ===== */
.ed {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  color: var(--eb-text);
  border-left: 1px solid var(--eb-border);
  background: var(--eb-bg);
}

.ed button {
  font-family: inherit;
}

/* ---- 头部 ---- */
.ed-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--eb-head-h);
  padding: 0 10px;
  background: var(--eb-bg-bar);
  border-bottom: 1px solid var(--eb-border);
}

.ed-title {
  flex: none;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--eb-text);
  white-space: nowrap;
}

.ed-mock-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: 1px solid var(--eb-done-border);
  border-radius: 5px;
  background: var(--eb-ok-bg);
  color: var(--eb-ok);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1.5;
  white-space: nowrap;
}

.ed-mock-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.ed-tabs {
  flex: none;
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: var(--eb-bg-card);
  border: 1px solid var(--eb-border);
}

.ed-tab {
  border: 0;
  background: transparent;
  color: var(--eb-muted);
  font-size: 11px;
  line-height: 1.4;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background 0.15s ease;
}

.ed-tab:hover {
  color: var(--eb-text);
}

.ed-tab.is-active {
  background: var(--eb-accent);
  color: #fff;
  font-weight: 600;
}

.ed-head-actions {
  margin-left: auto;
  flex: none;
  display: flex;
  align-items: center;
}

.ed-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  color: var(--eb-muted);
  font-size: 12px;
  padding: 4px 6px;
  border-radius: 7px;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background 0.15s ease;
}

.ed-reset-btn svg {
  width: 13px;
  height: 13px;
}

.ed-reset-btn:hover {
  color: var(--eb-accent);
  background: var(--eb-hover);
}

/* ---- 滚动主体 ---- */
.ed-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 10px 14px;
  scrollbar-width: thin;
  scrollbar-color: var(--eb-scroll-thumb) transparent;
}

.ed-body::-webkit-scrollbar {
  width: 9px;
}

.ed-body::-webkit-scrollbar-thumb {
  background: var(--eb-scroll-thumb);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}

.ed-body::-webkit-scrollbar-track {
  background: transparent;
}

.ed-count {
  font-size: 11px;
  color: var(--eb-faint);
  margin: 2px 2px 8px;
  letter-spacing: 0.03em;
}

/* 接口/表格展开动画：与目录树折叠一致（grid 行高 0fr ↔ 1fr，内容淡入） */
.ed-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.26s cubic-bezier(0.22, 0.8, 0.28, 1);
}

.ed-op.is-open > .ed-collapse,
.ed-table-item.is-open > .ed-collapse,
.ed-tag-group.is-open > .ed-collapse {
  grid-template-rows: 1fr;
}

.ed-collapse > .ed-collapse-inner {
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.2s ease,
    visibility 0s linear 0.26s;
}

.ed-op.is-open > .ed-collapse > .ed-collapse-inner,
.ed-table-item.is-open > .ed-collapse > .ed-collapse-inner,
.ed-tag-group.is-open > .ed-collapse > .ed-collapse-inner {
  opacity: 1;
  visibility: visible;
  transition:
    opacity 0.2s ease 0.04s,
    visibility 0s;
}

/* ---- 分组折叠 ---- */
.ed-chevron {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--eb-faint);
  transition:
    transform 0.16s ease,
    color 0.15s ease;
}

.ed-chevron svg {
  width: 12px;
  height: 12px;
}

.ed-tag-toggle,
.ed-table-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 5px 7px;
  margin: 2px 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.ed-tag-toggle:hover,
.ed-table-toggle:hover {
  background: var(--eb-hover);
}

.ed-tag-group.is-open > .ed-tag-toggle,
.ed-table-item.is-open > .ed-table-toggle {
  background: var(--eb-bg-card);
}

.ed-tag-group.is-open > .ed-tag-toggle .ed-chevron,
.ed-table-item.is-open > .ed-table-toggle .ed-chevron {
  color: var(--eb-gold);
  transform: rotate(90deg);
}

.ed-tag-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--eb-muted);
  text-transform: uppercase;
}

.ed-tag-group.is-open .ed-tag-title {
  color: var(--eb-gold);
}

.ed-tag-count {
  margin-left: auto;
  min-width: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--eb-hover);
  font-size: 10px;
  line-height: 16px;
  text-align: center;
  color: var(--eb-muted);
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.ed-tag-group.is-open .ed-tag-count,
.ed-table-item.is-open .ed-tag-count {
  background: var(--eb-gold-soft);
  color: var(--eb-gold);
}

.ed-tag-ops {
  padding: 4px 0 4px 4px;
}

/* ---- 数据库表浏览 ---- */
.ed-tables {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--eb-border);
}

.ed-table-count {
  margin-bottom: 2px;
  color: var(--eb-muted);
}

.ed-tag-icon,
.ed-table-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 13px;
  height: 13px;
  color: var(--eb-muted);
  transition: color 0.15s ease;
}

.ed-tag-icon svg,
.ed-table-icon svg {
  width: 100%;
  height: 100%;
}

.ed-tag-group.is-open .ed-tag-icon,
.ed-table-item.is-open .ed-table-icon {
  color: var(--eb-gold);
}

.ed-table-name {
  font-family: var(--eb-font);
  font-size: 11px;
  font-weight: 600;
  color: var(--eb-muted);
  transition: color 0.15s ease;
}

.ed-table-item.is-open .ed-table-name {
  color: var(--eb-gold);
}

.ed-table-empty {
  margin: 4px 0 10px;
  padding: 10px;
  border: 1px dashed var(--eb-border);
  border-radius: 8px;
  font-size: 11px;
  color: var(--eb-faint);
  text-align: center;
}

.ed-table-wrap {
  margin: 4px 0 10px;
  border: 1px solid var(--eb-border);
  border-radius: 8px;
  overflow-x: auto;
  background: var(--eb-bg);
  scrollbar-width: thin;
  scrollbar-color: var(--eb-scroll-thumb) transparent;
}

/* 提高特异性覆盖 rspress 文档全局 table 样式（display:block / 斑马纹 / 单元格边框） */
.ed .ed-table {
  display: table;
  width: 100%;
  /* 列少时铺满面板，列多时按内容宽度横向滚动，不挤压变形 */
  min-width: max-content;
  border-collapse: collapse;
  border: 0;
  margin: 0;
  overflow: visible;
  font-size: 11px;
  line-height: 1.4;
}

.ed .ed-table tr {
  border: 0;
  background: transparent;
  transition: none;
}

.ed .ed-table tbody tr:nth-child(2n) {
  background: transparent;
}

.ed .ed-table th {
  padding: 6px 8px;
  text-align: center;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--eb-faint);
  background: var(--eb-bg-tree);
  border: 0;
  border-bottom: 1px solid var(--eb-border);
  white-space: nowrap;
}

.ed-th-inner {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  vertical-align: middle;
}

.ed-pk-tag {
  display: inline-block;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 3px;
  color: var(--eb-gold);
  background: var(--eb-gold-soft);
  cursor: default;
}

.ed .ed-table td {
  padding: 6px 8px;
  text-align: center;
  font-family: var(--eb-font);
  font-size: 11px;
  line-height: 1.4;
  color: var(--eb-text);
  border: 0;
  border-bottom: 1px solid var(--eb-border);
  white-space: nowrap;
}

.ed .ed-table th:first-child,
.ed .ed-table td:first-child {
  padding-left: 10px;
}

.ed .ed-table th:last-child,
.ed .ed-table td:last-child {
  padding-right: 10px;
}

.ed .ed-table th.is-num,
.ed .ed-table td.is-num {
  font-variant-numeric: tabular-nums;
}

.ed .ed-table tbody tr:last-child td {
  border-bottom: 0;
}

.ed .ed-table tbody tr:hover td {
  background: var(--eb-bg-card);
}

.ed-cell-null {
  color: var(--eb-faint);
  font-style: italic;
}

/* ---- 接口卡片 ---- */
.ed-op {
  position: relative;
  margin-bottom: 8px;
  border: 1px solid var(--eb-card-border);
  border-radius: 10px;
  background: var(--eb-bg);
  overflow: hidden;
  transition:
    border-color 0.18s ease,
    background 0.18s ease;
}

.ed-op::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 2;
  width: 2px;
  background: var(--eb-gold);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.ed-op:hover {
  border-color: var(--eb-gold);
}

.ed-op.is-open {
  border-color: var(--eb-gold);
  background: var(--eb-bg-card);
}

.ed-op.is-open::before {
  opacity: 1;
}

.ed-op-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-right: 8px;
}

.ed-op-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 0 10px 11px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.ed-op-chevron {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--eb-faint);
  transition:
    transform 0.16s ease,
    color 0.15s ease;
}

.ed-op-chevron svg {
  width: 12px;
  height: 12px;
}

.ed-op-toggle:hover .ed-op-chevron {
  color: var(--eb-text);
}

.ed-op.is-open .ed-op-chevron {
  color: var(--eb-gold);
  transform: rotate(90deg);
}

.ed-badge {
  flex: none;
  width: 48px;
  text-align: center;
  font-family: var(--eb-font);
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  padding: 3px 0;
  border-radius: 5px;
  letter-spacing: 0.04em;
}

.ed-m-get { background: #3f8fd6; }
.ed-m-post { background: #2fb377; }
.ed-m-put { background: #d1943a; }
.ed-m-delete { background: #df6156; }
.ed-m-patch { background: #28b39f; }
.ed-m-head { background: #7d8494; }
.ed-m-options { background: #9a7dd4; }
.ed-m-trace { background: #c2a060; }

.ed-op-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ed-op-path-wrap {
  display: block;
  min-width: 0;
}

.ed-op-path {
  display: block;
  font-family: var(--eb-font);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--eb-text);
  letter-spacing: 0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-op-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ed-op-purpose-wrap {
  flex: 1;
  min-width: 0;
  display: block;
}

.ed-op-purpose {
  display: block;
  font-size: 11px;
  color: var(--eb-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-op-tags {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* HoverHint 包裹层转为 flex，消除行盒基线偏移，让徽标垂直居中 */
.ed-op-tags > span {
  display: inline-flex;
  align-items: center;
}

.ed-op-code-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 7px;
  color: var(--eb-muted);
  background: transparent;
  border: 1px solid var(--eb-border);
  cursor: pointer;
  transition:
    color 0.15s ease,
    border-color 0.15s ease,
    background 0.15s ease;
}

.ed-op-code-btn svg {
  width: 13px;
  height: 13px;
}

.ed-op-code-btn:hover {
  color: var(--eb-gold);
  border-color: var(--eb-gold);
  background: var(--eb-gold-soft);
}

.ed-auth-tag,
.ed-mcp-tag {
  display: inline-block;
  flex: none;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1;
  padding: 3px 6px;
  border-radius: 4px;
  cursor: default;
  border: 1px solid transparent;
}

.ed-auth-tag {
  color: var(--eb-auth);
  background: var(--eb-auth-soft);
}

.ed-mcp-tag {
  color: var(--eb-gold);
  background: var(--eb-gold-soft);
}

/* ---- 展开后的表单 ---- */
.ed-op-body {
  padding: 4px 12px 12px;
  border-top: 1px solid var(--eb-border);
}

.ed-group {
  margin-top: 10px;
}

.ed-group-title {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--eb-muted);
  letter-spacing: 0.04em;
  margin-bottom: 7px;
}

.ed-field {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 7px;
}

.ed-field-name {
  flex: none;
  width: 112px;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  font-family: var(--eb-font);
  font-size: 11.5px;
  color: var(--eb-field-name);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-field-name em {
  color: var(--eb-bad);
  font-style: normal;
  margin-left: 2px;
}

.ed-field .ed-input {
  flex: 1;
  min-width: 0;
}

.ed-input {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--eb-input-border);
  border-radius: 8px;
  background: var(--eb-input-bg);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.ed-input:hover {
  border-color: var(--eb-muted);
}

.ed-input:focus-within {
  border-color: var(--eb-accent);
  box-shadow: 0 0 0 3px var(--eb-auth-soft);
}

.ed-input input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--eb-text);
  font-family: var(--eb-font);
  font-size: 11.5px;
}

.ed-input input::placeholder {
  color: var(--eb-faint);
}

.ed-field-hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 4px;
  border-radius: 50%;
  background: var(--eb-hover);
  color: var(--eb-muted);
  font-size: 9px;
  font-weight: 700;
  font-style: normal;
  line-height: 1;
  cursor: help;
}

.ed-field-hint:hover,
.ed-field-hint:focus-visible {
  background: var(--eb-accent);
  color: #fff;
  outline: none;
}

.ed-auth-prefix {
  margin-right: 5px;
  padding-right: 6px;
  border-right: 1px solid var(--eb-input-border);
  color: var(--eb-muted);
  font-family: var(--eb-font);
  font-size: 11px;
  font-weight: 600;
  user-select: none;
}

.ed-textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid var(--eb-input-border);
  border-radius: 8px;
  background: var(--eb-input-bg);
  color: var(--eb-text);
  font-family: var(--eb-font);
  font-size: 11.5px;
  line-height: 1.55;
  resize: vertical;
  outline: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.ed-textarea:hover {
  border-color: var(--eb-muted);
}

.ed-textarea:focus {
  border-color: var(--eb-accent);
  box-shadow: 0 0 0 3px var(--eb-auth-soft);
}

/* ---- 执行按钮 ---- */
.ed-actions {
  display: flex;
  margin-top: 12px;
}

.ed-execute {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 34px;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #fff;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  background: var(--eb-accent);
  transition:
    background 0.15s ease,
    transform 0.12s ease;
}

.ed-execute:hover:not(:disabled) {
  background: var(--eb-accent-hover);
}

.ed-execute:active:not(:disabled) {
  transform: translateY(1px);
}

.ed-execute:disabled {
  opacity: 0.6;
  cursor: default;
}

.ed-spinner {
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ed-spin 0.7s linear infinite;
}

@keyframes ed-spin {
  to {
    transform: rotate(360deg);
  }
}

/* ---- 响应区 ---- */
.ed-response {
  margin-top: 14px;
}

.ed-response-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.ed-response-head .ed-group-title {
  margin-bottom: 0;
}

.ed-status-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 0.02em;
}

.ed-status-tag.is-ok {
  color: var(--eb-ok);
  background: var(--eb-ok-bg);
}

.ed-status-tag.is-err {
  color: var(--eb-bad);
  background: var(--eb-bad-bg);
}

.ed-error-text {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: var(--eb-danger-text);
}

.ed-response-body {
  margin: 6px 0 0;
  background: var(--eb-bg-tree);
  border: 1px solid var(--eb-border);
  border-radius: 8px;
  padding: 9px 11px;
  font-family: var(--eb-font);
  font-size: 11px;
  line-height: 1.6;
  color: var(--eb-code-text);
  max-height: 280px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  scrollbar-width: thin;
  scrollbar-color: var(--eb-scroll-thumb) transparent;
}

.ed-response-body::-webkit-scrollbar {
  width: 9px;
}

.ed-response-body::-webkit-scrollbar-thumb {
  background: var(--eb-scroll-thumb);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}

.ed-no-response {
  font-size: 11.5px;
  color: var(--eb-faint);
  margin-top: 6px;
}

/* ---- 悬浮提示：Ant Design Tooltip 风格（portal 到 body，固定深色气泡 + 箭头 + 缩放淡入） ---- */
.ed-hint {
  position: fixed;
  z-index: 1000;
  max-width: 250px;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  font-size: 12px;
  line-height: 1.5714;
  text-align: left;
  white-space: normal;
  word-break: break-word;
  pointer-events: none;
  opacity: 0;
  transform: scale(0.85);
  box-shadow:
    0 6px 16px 0 rgba(0, 0, 0, 0.08),
    0 3px 6px -4px rgba(0, 0, 0, 0.12),
    0 9px 28px 8px rgba(0, 0, 0, 0.05);
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}

.ed-hint-top {
  transform-origin: center bottom;
}

.ed-hint-bottom {
  transform-origin: center top;
}

.ed-hint.is-open {
  opacity: 1;
  transform: scale(1);
}

.ed-hint-arrow {
  position: absolute;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  background: rgba(0, 0, 0, 0.85);
  transform: rotate(45deg);
}

.ed-hint-top .ed-hint-arrow {
  bottom: -3px;
}

.ed-hint-bottom .ed-hint-arrow {
  top: -3px;
}

/* ---- 重置 Toast（面板内绝对定位） ---- */
.ed-toast {
  position: absolute;
  left: 50%;
  bottom: 16px;
  z-index: 20;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 9px;
  background: var(--eb-bg-card);
  border: 1px solid var(--eb-border);
  color: var(--eb-text);
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 10px 30px rgba(15, 18, 25, 0.16);
  animation: ed-toast-in 0.18s ease;
}

.ed-toast svg {
  width: 13px;
  height: 13px;
  color: var(--eb-done);
}

html.dark .ed-toast {
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.5);
}

@keyframes ed-toast-in {
  from {
    opacity: 0;
    transform: translate(-50%, 6px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .eb-collapse,
  .eb-chevron,
  .ed-collapse,
  .ed-collapse > .ed-collapse-inner,
  .ed-op,
  .ed-op::before,
  .ed-op-chevron,
  .ed-chevron,
  .ed-execute,
  .ed-toast,
  .ed-hint {
    transition: none;
    animation: none;
  }
}

/* 中等宽度：调试面板落到代码区下方 */
@media (max-width: 1480px) {
  .eb {
    grid-template-columns: var(--eb-tree-w) minmax(0, 1fr);
    height: auto;
  }

  .eb-tree,
  .eb-main {
    height: 560px;
  }

  .ed {
    grid-column: 1 / -1;
    height: 520px;
    border-left: 0;
    border-top: 1px solid var(--eb-border);
  }
}

@media (max-width: 900px) {
  .eb {
    position: relative;
    grid-template-columns: 1fr;
    height: auto;
  }

  .eb-main {
    height: 480px;
  }

  /* 目录默认收起，由 bar 上的开关唤出为悬浮抽屉，不再占据代码上方空间 */
  .eb-bar {
    position: relative;
    z-index: 40;
  }

  .eb-tree-toggle {
    display: inline-flex;
  }

  .eb-tree {
    position: absolute;
    /* 紧贴工具条下边缘（与 --eb-head-h 同源） */
    top: var(--eb-head-h);
    bottom: 0;
    left: 0;
    width: 280px;
    max-width: 86%;
    height: auto;
    z-index: 30;
    border-right: 1px solid var(--eb-border);
    border-bottom: 0;
    box-shadow: 10px 0 28px rgba(15, 18, 25, 0.22);
    transform: translateX(-105%);
    visibility: hidden;
    transition:
      transform 0.22s ease,
      visibility 0s linear 0.22s;
  }

  .eb-tree.is-open {
    transform: translateX(0);
    visibility: visible;
    transition: transform 0.22s ease;
  }

  .eb-tree-scroll {
    max-height: none;
  }

  .eb-tree-backdrop.is-open {
    display: block;
    position: absolute;
    inset: 0;
    z-index: 20;
    background: rgba(15, 18, 25, 0.38);
  }

  .ed {
    height: 560px;
  }
}

/* GitHub 按钮桌面端只显示文字；极窄屏退化为图标，为常显的「接口调试」文字让位 */
.eb-github-icon {
  display: none;
}

@media (max-width: 400px) {
  .eb-bar {
    gap: 8px;
    padding: 0 10px;
  }

  .eb-actions {
    gap: 6px;
  }

  .eb-github-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    justify-content: center;
  }

  .eb-github-icon {
    display: inline-flex;
  }

  .eb-github-label {
    display: none;
  }
}

/* ===== 左目录 / 右调试面板折叠（>900px 为常驻栏模式；≤900 目录走抽屉） ===== */

/* 调试面板隐藏在所有断点通用：列模板由各断点默认值兜底 */
.eb.is-debug-collapsed .ed {
  display: none;
}

/* 中屏（901–1480px）：目录折叠后只剩代码列，调试面板仍在下方跨列 */
@media (min-width: 901px) and (max-width: 1480px) {
  .eb.is-tree-collapsed {
    grid-template-columns: 0px minmax(0, 1fr);
  }
}

/* 宽屏（>1480px）：按折叠组合收掉对应 grid 轨道 */
@media (min-width: 1481px) {
  .eb.is-tree-collapsed {
    grid-template-columns: 0px minmax(0, 1fr) var(--eb-debug-w);
  }

  .eb.is-debug-collapsed {
    grid-template-columns: var(--eb-tree-w) minmax(0, 1fr) 0px;
  }

  .eb.is-tree-collapsed.is-debug-collapsed {
    grid-template-columns: 0px minmax(0, 1fr) 0px;
  }
}

/* 目录折叠后裁剪内容并移出可访问性树（仅常驻栏模式，窄屏抽屉不受影响） */
@media (min-width: 901px) {
  .eb.is-tree-collapsed .eb-tree {
    width: 0;
    min-width: 0;
    overflow: hidden;
    visibility: hidden;
  }
}
```

#### `website/styles/global.css`

- 状态：修改，改动 +98 / -0

```css
/* 首页 Hero「示例项目」按钮：琥珀金配色，区别于品牌渐变按钮与灰色按钮
   （金色与示例浏览器面板 --eb-gold 一致；h1 后唯一的 actions 容器限定作用域）。
   暗色主题下 .dark .button.alt:hover 特异性 (0,4,0) 会覆盖此处的背景，
   且主题按钮 transition:all 无法插值渐变；故用 html.dark 前缀提升特异性，
   hover 保持同一张渐变（不切换 background-image），避免金底突隐成灰底而闪烁。 */
h1 ~ div > div.flex a[href*="/examples/"],
html.dark h1 ~ div > div.flex a[href*="/examples/"] {
  border-color: transparent;
  color: #241c05;
  background-color: #d4af37;
  background-image: linear-gradient(275deg, #b8902a 3%, #d4af37 97%);
}

h1 ~ div > div.flex a[href*="/examples/"]:hover,
html.dark h1 ~ div > div.flex a[href*="/examples/"]:hover {
  color: #241c05;
  background-color: #d4af37;
  background-image: linear-gradient(275deg, #b8902a 3%, #d4af37 97%);
  filter: brightness(1.06);
}

/* 首页 Hero 品牌图标：主题给图片容器写了 md:none，但编译产物中该规则缺失，
   导致 768–1023px 区间图片仍显示；且有图时装饰光斑右移到 75% 会撑出横向滚动。
   此区间补齐隐藏图片与光斑，图标仅在 ≥1024px 桌面端展示 */
@media (min-width: 768px) and (max-width: 1023.98px) {
  .rspress-home-hero-image {
    display: none !important;
  }

  /* 有图时主题把装饰光斑右移到 left:75%，此处会溢出视口；随图片一并隐藏 */
  div:has(> div > .rspress-home-hero-image) > [class*="mask_"] {
    display: none;
  }
}

/* 首页 Hero 图标辉光（仿 Vite 官网 logo 周围光晕，仅 ≥1024px 桌面端）：
   图标背后铺一层青绿色径向渐变并缓慢呼吸，图标本身叠加同色投影；
   颜色取自 favicon 主色，明暗主题分别调强度 */
@media (min-width: 1024px) {
  .rspress-home-hero-image {
    position: relative;
    isolation: isolate;
  }

  .rspress-home-hero-image::before {
    content: "";
    position: absolute;
    inset: -10%;
    z-index: -1;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(circle at 50% 50%,
      rgba(45, 212, 191, 0.40) 0%,
      rgba(20, 184, 166, 0.22) 40%,
      rgba(13, 148, 136, 0.08) 60%,
      transparent 72%);
    filter: blur(20px);
    opacity: 0.85;
    animation: eb-hero-glow 7s ease-in-out infinite alternate;
  }

  .rspress-home-hero-image img {
    position: relative;
    z-index: 1;
    filter: drop-shadow(0 10px 24px rgba(13, 148, 136, 0.25));
  }

  html.dark .rspress-home-hero-image::before {
    background: radial-gradient(circle at 50% 50%,
      rgba(45, 212, 191, 0.55) 0%,
      rgba(20, 184, 166, 0.30) 40%,
      rgba(13, 148, 136, 0.12) 60%,
      transparent 72%);
  }

  html.dark .rspress-home-hero-image img {
    filter: drop-shadow(0 0 22px rgba(45, 212, 191, 0.38));
  }
}

@keyframes eb-hero-glow {
  from {
    opacity: 0.68;
    transform: scale(0.94);
  }

  to {
    opacity: 1;
    transform: scale(1.05);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rspress-home-hero-image::before {
    animation: none;
  }
}

/* 顶部导航「友链」外部站点图标（顶级项与下拉项结构不同，分别匹配） */
a[href^="https://fastapi.tiangolo.com"] > div.rspress-nav-menu-item::before,
a[href^="https://docs.pydantic.dev"] > div.rspress-nav-menu-item::before,
a[href^="https://tortoise.github.io"] > div.rspress-nav-menu-item::before,
a[href^="https://gofastmcp.com"] > div.rspress-nav-menu-item::before,
a[href^="https://fastapi.tiangolo.com"] div.flex::before,
a[href^="https://docs.pydantic.dev"] div.flex::before,
a[href^="https://tortoise.github.io"] div.flex::before,
a[href^="https://gofastmcp.com"] div.flex::before {
  content: "";
  flex: none;
  width: 18px;
  height: 18px;
  margin-right: 6px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

a[href^="https://fastapi.tiangolo.com"] > div.rspress-nav-menu-item::before,
a[href^="https://fastapi.tiangolo.com"] div.flex::before {
  background-image: url("./links/fastapi.svg");
}

a[href^="https://docs.pydantic.dev"] > div.rspress-nav-menu-item::before,
a[href^="https://docs.pydantic.dev"] div.flex::before {
  background-image: url("./links/pydantic.svg");
}

a[href^="https://tortoise.github.io"] > div.rspress-nav-menu-item::before,
a[href^="https://tortoise.github.io"] div.flex::before {
  background-image: url("./links/tortoise.svg");
}

a[href^="https://gofastmcp.com"] > div.rspress-nav-menu-item::before,
a[href^="https://gofastmcp.com"] div.flex::before {
  background-image: url("./links/fastmcp.svg");
}
```

### 4.5 仓库根目录

#### `LICENSE`

- 状态：新增，改动 +21 / -0

```
MIT License

Copyright (c) 2026 hfdy0935

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

#### `README.md`

- 状态：修改，改动 +113 / -115

````markdown
<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

English | [简体中文](https://github.com/hfdy0935/fastapi-boot/blob/main/README.zh-CN.md)

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.54-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;A simple yet powerful toolkit for FastAPI, supporting CBV, dependency injection, declarative shared route dependencies, lifespan and more — built for **productivity**.

> cbv: class based view

**Features**

- 📦 **Ready out of the box, FastAPI-friendly**: compatible with FastAPI, with CLI scaffolding and incremental migration.
- 🐎 **CBV, FBV, IOC, DI and AOP**: freely nest class and function views; declare dependencies once as class attributes, no repeated dependency declarations.
- 🧰 **A rich toolbox**: routing, dependencies, middleware, lifecycle, SQL, MCP and sub-applications.
- 🎯 **Zero learning curve**: stays close to plain FastAPI, so existing capabilities keep working.

## Quick Start

### Requirements

- Python 3.11+
- FastAPI ≥ 0.169 (with Pydantic v2 and Uvicorn)

### Installation

```bash
pip install fastapi-boot
# or with uv
uv add fastapi-boot

# Optional: MCP tool support (FastMCP)
pip install "fastapi-boot[mcp]"
# Optional: Tortoise database helpers
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # all
```

### CLI Scaffolding

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

Generated project structure:

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

Run `python main.py` to start the server.

### Main Features Example

```py
import uvicorn
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    MCPTool,
    Post,
    provide_app,
)


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return {'id': user_id, 'name': 'fastapi-boot'}


@Controller('/user')
class UserController:
    service: UserService

    @MCPTool(description='Get user info')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


app = provide_app(controllers=[UserController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

### Comparison with Plain FastAPI

The same endpoints implemented with plain FastAPI:

```py
import uvicorn
from fastapi import APIRouter, FastAPI


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


app = FastAPI()
mcp = app.mcp()

user_router = APIRouter(prefix='/user')


@mcp.tool(description='Get user info')
@user_router.get('/{user_id}')
async def get_user(user_id: int):
    return get_user_data(user_id)


@user_router.post('/me')
async def me():
    return {'current_user': get_user_data(0)}


app.include_router(user_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

- **Route organization**: fastapi-boot groups endpoints in a `@Controller` class with `@Get`/`@Post` methods; plain FastAPI mounts standalone functions on an `APIRouter`.
- **Dependency injection**: fastapi-boot registers the Service with `@Injectable` and declares `service: UserService` once on the class, shared by all endpoints; plain FastAPI calls a plain function directly (as projects grow, you manage instances yourself or declare `Depends` on each endpoint).
- **App assembly**: fastapi-boot registers controllers via `provide_app(controllers=[...])`; plain FastAPI creates `FastAPI()` and calls `include_router` manually.
- **MCP tool**: fastapi-boot just stacks `@MCPTool()` on the route; plain FastAPI has to create the MCP server with `app.mcp()` first, then stack the `mcp.tool()` decorator on the route.

### Tortoise Helpers

```py
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## Documentation

- Online docs: [English](https://hfdy0935.github.io/fastapi-boot/en/) · [中文](https://hfdy0935.github.io/fastapi-boot/)
- Examples: [Feature examples](https://hfdy0935.github.io/fastapi-boot/en/examples/) · [Project structure (ordering system)](https://hfdy0935.github.io/fastapi-boot/en/examples/project-structure)
- All API: [English](https://hfdy0935.github.io/fastapi-boot/en/api/) · [中文](https://hfdy0935.github.io/fastapi-boot/api/)
- Release notes: [Release Notes](https://hfdy0935.github.io/fastapi-boot/en/release-notes/)
- Feedback: [GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI: [fastapi-boot](https://pypi.org/project/fastapi-boot/)

## Contributing

Issues and PRs are welcome. For local development:

```bash
uv sync                    # install dependencies
cd tests && uv run pytest  # run tests
cd website && npm run dev  # preview docs locally
```

If you find this project useful, please consider giving it a [Star](https://github.com/hfdy0935/fastapi-boot).

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
````

#### `README.zh-CN.md`

- 状态：新增，改动 +192 / -0

````markdown
<p align="center">
  <img src="https://raw.githubusercontent.com/hfdy0935/fastapi-boot/refs/heads/main/assets/favicon.png" width="120" alt="FastAPI Boot">
</p>

<h1 align="center">FastAPIBoot</h1>

<div align="center">

[English](https://github.com/hfdy0935/fastapi-boot/blob/main/README.md) | 简体中文

[![test](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/test.yml)
[![build&publish](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml/badge.svg)](https://github.com/hfdy0935/fastapi-boot/actions/workflows/build_publish.yml)
[![coverage](https://img.shields.io/codecov/c/github/hfdy0935/fastapi-boot)](https://codecov.io/gh/hfdy0935/fastapi-boot)
[![pypi](https://img.shields.io/badge/pypi-v0.0.54-blue)](https://pypi.org/project/fastapi-boot/)
[![support-version](https://img.shields.io/badge/python-3.11%2B-orange)]()

</div>

&emsp;&emsp;简单易用、功能强大的FastAPI工具库，支持CBV、依赖注入、声明式公共路由依赖和生命周期等写法，为**提高效率**而生。

> cbv: class based view

**特点**

- 📦 **开箱即用，FastAPI 友好**：兼容 FastAPI，支持 CLI 初始化与渐进式迁移。
- 🐎 **CBV、FBV、IOC、DI、AOP**：类视图/函数视图自由嵌套，类属性声明注入，告别重复依赖声明。
- 🧰 **一大堆好用的工具**：路由、依赖、中间件、生命周期、SQL、MCP、子应用挂载。
- 🎯 **零学习成本**：写法贴近原生 FastAPI，原有能力直接可用。

## 快速开始

### 环境要求

- Python 3.11+
- FastAPI ≥ 0.169（含 Pydantic v2、Uvicorn）

### 安装

```bash
pip install fastapi-boot
# 或者使用 uv
uv add fastapi-boot

# 可选：MCP 工具能力（FastMCP）
pip install "fastapi-boot[mcp]"
# 可选：Tortoise 数据库工具
pip install "fastapi-boot[db]"            # SQLite
pip install "fastapi-boot[db-mysql]"      # MySQL
pip install "fastapi-boot[db-postgresql]" # PostgreSQL
pip install "fastapi-boot[db-all]"        # 全部
```

### CLI 初始化

```bash
fastapi-boot --host=localhost --port=8000 --reload --name=Demo
```

生成的项目结构：

```
.
├── main.py
└── src/
    └── controller/
        └── Demo.py
```

运行 `python main.py` 启动服务。

### 主要功能示例

```py
import uvicorn
from fastapi_boot.core import (
    Controller,
    Get,
    Injectable,
    MCPTool,
    Post,
    provide_app,
)


@Injectable
class UserService:
    def get(self, user_id: int) -> dict:
        return {'id': user_id, 'name': 'fastapi-boot'}


@Controller('/user')
class UserController:
    service: UserService

    @MCPTool(description='获取用户信息')
    @Get('/{user_id}')
    async def get_user(self, user_id: int):
        return self.service.get(user_id)

    @Post('/me')
    async def me(self):
        return {'current_user': self.service.get(0)}


app = provide_app(controllers=[UserController])


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

### 与原生 FastAPI 对比

同样实现这些接口，用原生 FastAPI 需要：

```py
import uvicorn
from fastapi import APIRouter, FastAPI


def get_user_data(user_id: int) -> dict:
    return {'id': user_id, 'name': 'fastapi-boot'}


app = FastAPI()
mcp = app.mcp()

user_router = APIRouter(prefix='/user')


@mcp.tool(description='获取用户信息')
@user_router.get('/{user_id}')
async def get_user(user_id: int):
    return get_user_data(user_id)


@user_router.post('/me')
async def me():
    return {'current_user': get_user_data(0)}


app.include_router(user_router)


if __name__ == '__main__':
    uvicorn.run('main:app', reload=True)
```

- **路由组织**：fastapi-boot 用 `@Controller` 类集中管理接口（`@Get`/`@Post` 装饰方法）；原生 FastAPI 用 `APIRouter` 挂载独立函数。
- **依赖注入**：fastapi-boot 通过 `@Injectable` 注册 Service，类属性 `service: UserService` 声明一次所有接口共享；原生 FastAPI 直接调用普通函数（业务复杂后需自行管理实例或用 `Depends` 逐个声明）。
- **应用组装**：fastapi-boot 由 `provide_app(controllers=[...])` 统一注册控制器；原生 FastAPI 需要手动创建 `FastAPI` 并 `include_router`。
- **MCP 工具**：fastapi-boot 只需在路由上叠加 `@MCPTool()`；原生 FastAPI 需先通过 `app.mcp()` 创建 MCP 实例，再在路由上叠加 `mcp.tool()` 装饰器。

### Tortoise 工具

```py
from fastapi_boot.core import Injectable
from fastapi_boot.tortoise_utils import Select
from src.model import User
from src.schema import UserVO


@Injectable
class UserDao:
    @Select('select * from {table} where id={id}').fill(table=User.Meta.table)
    async def get_by_id(self, id: int) -> UserVO: ...
```

## 文档

- 在线文档：[中文](https://hfdy0935.github.io/fastapi-boot/) · [English](https://hfdy0935.github.io/fastapi-boot/en/)
- 示例项目：[功能示例](https://hfdy0935.github.io/fastapi-boot/examples/) · [项目组织（点餐系统）](https://hfdy0935.github.io/fastapi-boot/examples/project-structure)
- 所有 API：[中文](https://hfdy0935.github.io/fastapi-boot/api/) · [English](https://hfdy0935.github.io/fastapi-boot/en/api/)
- 更新记录：[Release Notes](https://hfdy0935.github.io/fastapi-boot/release-notes/)
- 问题反馈：[GitHub Issues](https://github.com/hfdy0935/fastapi-boot/issues)
- PyPI：[fastapi-boot](https://pypi.org/project/fastapi-boot/)

## 参与贡献

欢迎提交 Issue 和 PR。本地开发：

```bash
uv sync                    # 安装依赖
cd tests && uv run pytest  # 运行测试
cd website && npm run dev  # 本地预览文档站
```

如果觉得这个项目对你有帮助，欢迎点个 [Star](https://github.com/hfdy0935/fastapi-boot) 支持一下。

## License

[MIT](https://github.com/hfdy0935/fastapi-boot/blob/main/LICENSE) © hfdy0935
````

#### `pyproject.toml`

- 状态：修改，改动 +1 / -1

```toml
[project]
name = "fastapi-boot-project"
version = "0.0.54"
description = "FastAPI tools"
readme = "README.md"
authors = [{ name = "hfdy", email = "hfdy09354121794@gmail.com" }]
requires-python = ">=3.11"

[tool.uv.workspace]
members = ["fastapi_boot", "tests"]
```

