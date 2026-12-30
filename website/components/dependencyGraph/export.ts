import type { EdgeGeometry, Position } from './geometry';
import {
  GRAPH_CANVAS,
  GRAPH_NODE,
  type BeanRole,
  type DependencyGraph,
  type GraphNode,
} from './types';

export type GraphTheme = {
  canvas: string;
  nodeBg: string;
  border: string;
  text: string;
  muted: string;
  grid: string;
  roles: Record<BeanRole, { color: string; soft: string }>;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGraphSvg(
  graph: DependencyGraph,
  positions: Record<string, Position>,
  edges: EdgeGeometry[],
  nodeById: Map<string, GraphNode>,
  theme: GraphTheme,
): string {
  const w = GRAPH_NODE.width;
  const h = GRAPH_NODE.height;
  const { width, height } = GRAPH_CANVAS;

  const edgeParts = edges
    .map(({ edge, path, arrow }) => {
      const role = nodeById.get(edge.source)?.role ?? 'bean';
      const color = theme.roles[role]?.color ?? theme.muted;
      return [
        `<path d="${path}" fill="none" stroke="${color}" stroke-width="1.6" opacity="0.55" stroke-dasharray="7 4" stroke-linecap="round"/>`,
        `<polygon points="${arrow}" fill="${color}" opacity="0.65"/>`,
      ].join('');
    })
    .join('');

  const nodeParts = graph.nodes
    .map((node, index) => {
      const pos = positions[node.id];
      if (!pos) return '';
      const role = theme.roles[node.role] ?? theme.roles.bean;
      const clipId = `name-clip-${index}`;
      const meta = node.role === 'bean' ? '' : node.detail ?? '';
      const nameY = meta ? pos.y + 22 : pos.y + 30;
      return [
        `<clipPath id="${clipId}"><rect x="${pos.x + 14}" y="${pos.y + 6}" width="${w - 28}" height="${h - 12}"/></clipPath>`,
        `<rect x="${pos.x}" y="${pos.y}" width="${w}" height="${h}" rx="10" fill="${theme.nodeBg}" stroke="${theme.border}"/>`,
        `<rect x="${pos.x}" y="${pos.y}" width="3" height="${h}" rx="1.5" fill="${role.color}"/>`,
        `<g clip-path="url(#${clipId})">`,
        `<text x="${pos.x + 14}" y="${nameY}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12.5" font-weight="600" fill="${theme.text}">${escapeXml(node.name)}</text>`,
        meta
          ? `<text x="${pos.x + 14}" y="${pos.y + 39}" font-family="'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace" font-size="10.5" fill="${theme.muted}">${escapeXml(meta)}</text>`
          : '',
        '</g>',
      ].join('');
    })
    .join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    '<defs>',
    `<pattern id="dot-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${theme.grid}"/></pattern>`,
    '</defs>',
    `<rect width="${width}" height="${height}" fill="${theme.canvas}"/>`,
    `<rect width="${width}" height="${height}" fill="url(#dot-grid)"/>`,
    `<g>${edgeParts}</g>`,
    `<g>${nodeParts}</g>`,
    '</svg>',
  ].join('');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(svg: string, filename: string): void {
  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

export async function downloadPng(svg: string, filename: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load graph SVG'));
      img.src = url;
    });
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = GRAPH_CANVAS.width * scale;
    canvas.height = GRAPH_CANVAS.height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (blob) triggerDownload(blob, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
