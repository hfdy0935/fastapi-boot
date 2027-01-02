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

export function McpToolIcon() {
  // Lucide wrench（ISC License），24x24 viewBox
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z" />
    </svg>
  );
}
