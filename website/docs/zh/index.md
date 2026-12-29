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
