---
pageType: home

hero:
  name: FastAPI Boot
  text: 简单易用、功能强大的 FastAPI 工具库
  tagline: 支持 CBV、依赖注入、声明式公共路由依赖和生命周期，为提高效率而生
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/
    - theme: alt
      text: 查看 API
      link: /api/

features:
  - title: 无缝集成 FastAPI
    details: 完全继承 FastAPI 的能力，开箱即用，并支持通过 CLI 一键初始化项目。
  - title: CBV / FBV 自由混用
    details: 类视图与函数视图可以任意嵌套，路由层级关系更清晰。
  - title: 践行 IOC / DI / AOP
    details: 类属性声明即可完成依赖注入，无需手写装配代码，开发更高效。
  - title: 公共依赖提取
    details: 结合多层 CBV，把重复的 Depends 提取为一行类属性，告别 endpoint 里的参数堆砌。
  - title: 丰富的内置工具
    details: HTTP / WebSocket 中间件、Tortoise ORM 工具开箱即用，生命周期与异常处理直接沿用 FastAPI。
---
