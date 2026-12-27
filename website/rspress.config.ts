import { defineConfig } from 'rspress/config';

export default defineConfig({
  root: 'docs',
  // GitHub Pages 项目站点地址：https://hfdy0935.github.io/fastapi-boot/
  base: '/fastapi-boot/',
  title: 'FastAPI Boot',
  description: '简单易用、功能强大的 FastAPI 工具库',
  lang: 'zh',
  themeConfig: {
    logoText: 'FastAPI Boot',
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
    ],
    socialLinks: [
      {
        icon: 'github',
        mode: 'link',
        content: 'https://github.com/hfdy0935/fastapi-boot',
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
    },
    editLink: {
      docRepoBaseUrl:
        'https://github.com/hfdy0935/fastapi-boot/tree/main/website/docs',
      text: '在 GitHub 上编辑此页',
    },
    lastUpdated: true,
    outline: { level: [2, 3] },
    footer: {
      message: 'MIT Licensed | Copyright © 2024-present hfdy',
    },
  },
});
