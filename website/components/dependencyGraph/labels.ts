import type { BeanRole } from './types';

export type GraphLang = 'zh' | 'en';

export type GraphLabels = {
  title: string;
  hint: string;
  close: string;
  reset: string;
  viewCode: string;
  export: string;
  exportSvg: string;
  exportPng: string;
  empty: string;
  roles: Record<BeanRole, string>;
};

export const labels: Record<GraphLang, GraphLabels> = {
  zh: {
    title: '模块依赖关系',
    hint: '拖动节点调整位置，Command + 滚轮缩放，拖动画布平移',
    close: '关闭',
    reset: '复原',
    viewCode: '查看代码',
    export: '导出',
    exportSvg: '导出 SVG',
    exportPng: '导出 PNG',
    empty: '当前示例没有可展示的 Bean 依赖',
    roles: {
      app: 'App',
      controller: 'Controller',
      service: 'Service',
      repository: 'Repository',
      bean: '其他 Bean',
    },
  },
  en: {
    title: 'Module Dependencies',
    hint: 'Drag nodes to rearrange, Command + scroll to zoom, drag canvas to pan',
    close: 'Close',
    reset: 'Reset',
    viewCode: 'View code',
    export: 'Export',
    exportSvg: 'Export SVG',
    exportPng: 'Export PNG',
    empty: 'No Bean dependencies in this example',
    roles: {
      app: 'App',
      controller: 'Controller',
      service: 'Service',
      repository: 'Repository',
      bean: 'Other Bean',
    },
  },
};
