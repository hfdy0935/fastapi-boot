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
  logo: '/favicon.svg',
  logoText: 'FastAPI Boot',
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
            text: '更新记录',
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
                { text: 'API 用法示例', link: '/examples/' },
                { text: '点餐系统', link: '/examples/order-system' },
              ],
            },
          ],
          '/api/': [
            {
              text: '总览',
              items: [{ text: '所有 API', link: '/api/' }],
            },
            {
              text: '入口',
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
              text: 'MCP 工具',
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
              text: '更新记录',
              items: [{ text: '全部版本', link: '/release-notes/' }],
            },
            {
              text: '版本',
              items: [
                { text: 'v0.0.56', link: '/release-notes/v0.0.56' },
                { text: 'v0.0.55', link: '/release-notes/v0.0.55' },
              ],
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
            text: 'Changelog',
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
                { text: 'API Showcase', link: '/en/examples/' },
                { text: 'Ordering System', link: '/en/examples/order-system' },
              ],
            },
          ],
          '/en/api/': [
            {
              text: 'Overview',
              items: [{ text: 'All API', link: '/en/api/' }],
            },
            {
              text: 'Entry',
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
              text: 'MCP Tools',
              items: [{ text: 'MCPTool', link: '/en/api/mcp/mcp-tool' }],
            },
            {
              text: 'Tortoise Tools',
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
              text: 'Changelog',
              items: [{ text: 'All versions', link: '/en/release-notes/' }],
            },
            {
              text: 'Versions',
              items: [
                { text: 'v0.0.56', link: '/en/release-notes/v0.0.56' },
                { text: 'v0.0.55', link: '/en/release-notes/v0.0.55' },
              ],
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
    outline: true,
    footer: {
      message: 'MIT Licensed | Copyright © 2024-present hfdy',
    },
  },
});
