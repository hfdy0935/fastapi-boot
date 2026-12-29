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
