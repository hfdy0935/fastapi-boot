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
          '/api/': [
            {
              text: 'API 参考',
              items: [{ text: '所有 API', link: '/api/' }],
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
          '/en/api/': [
            {
              text: 'API Reference',
              items: [{ text: 'All API', link: '/en/api/' }],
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
