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
