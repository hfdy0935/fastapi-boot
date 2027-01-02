import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { ApiDebugPanel } from './ApiDebugPanel';
import { DependencyGraphModal } from './dependencyGraph';
import {
  EXAMPLE_PROJECTS,
  type ExampleProjectId,
  type McpToolConfig,
} from '../data/exampleProjects';
import type { Operation } from './debugPanel/types';
import { CodeViewer } from './exampleBrowser/CodeViewer';
import { FileTree } from './exampleBrowser/FileTree';
import { ExampleToolbar } from './exampleBrowser/Toolbar';
import { labels } from './exampleBrowser/labels';
import { buildTree, collectDirPaths } from './exampleBrowser/tree';
import type { FileEntry, Lang, LineRange } from './exampleBrowser/types';
import {
  DEBUG_COLLAPSED_KEY,
  TREE_COLLAPSED_KEY,
  copyText,
  githubFileUrl,
  readStoredFlag,
} from './exampleBrowser/utils';
import '../styles/examples/browser.css';
import '../styles/examples/debug-panel.css';
import '../styles/examples/request-card.css';
import '../styles/examples/tooltip.css';
import '../styles/examples/toast.css';
import '../styles/examples/layout.css';
import '../styles/examples/graph.css';

export function ExampleBrowser({
  lang = 'zh',
  project = 'api-showcase',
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
  // files.json 里只有路径清单；代码内容在构建期由 import.meta.glob 从示例源码读取
  const files = useMemo<FileEntry[]>(
    () => {
      const contentMap = new Map(projectConfig.snippets.map((s) => [s.path, s.content]));
      return projectConfig.files.map((f) => ({
        path: f.path,
        content: contentMap.get(f.path) ?? '',
      }));
    },
    [projectConfig],
  );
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
  const [codeTarget, setCodeTarget] = useState<LineRange | null>(null);

  const initialExpanded = useMemo(() => collectDirPaths(tree), [tree]);
  const [expanded, setExpanded] = useState<Set<string>>(initialExpanded);
  // 窄屏（≤900px）下目录变为悬浮抽屉，默认收起
  const [treeOpen, setTreeOpen] = useState(false);
  // 宽屏（>900px）下常驻目录列的收起态；调试面板全断点可收起
  const [treeCollapsed, setTreeCollapsed] = useState(() => readStoredFlag(TREE_COLLAPSED_KEY));
  const [debugCollapsed, setDebugCollapsed] = useState(() => readStoredFlag(DEBUG_COLLAPSED_KEY));
  const [graphOpen, setGraphOpen] = useState(false);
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
      // 只在 >1480px 宽屏下撑满视口高度；≤1480px 时调试面板落在代码区下方，
      // 高度由 CSS 断点固定，此时内联高度会把下方内容裁掉且无法滚动
      if (!window.matchMedia('(min-width: 1481px)').matches) {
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
  const githubUrl = githubFileUrl(selected, projectConfig.srcDir);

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

  const openGraphNodeFile = (file: string, line?: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      const parts = file.split('/');
      for (let i = 1; i < parts.length; i++) {
        next.add(parts.slice(0, i).join('/'));
      }
      return next;
    });
    setSelected(file);
    setCodeTarget(line ? { startLine: line, endLine: line } : null);
    setTreeOpen(false);
    setGraphOpen(false);
  };

  const openMcpToolCode = (appKey: string, tool: McpToolConfig) => {
    const location =
      tool.location ?? projectConfig.endpointMap[appKey]?.[tool.httpKey ?? ''];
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
    await copyText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const copyPath = async () => {
    await copyText(selected);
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
      <FileTree
        title={t.treeTitle}
        tree={tree}
        selected={selected}
        expanded={expanded}
        treeOpen={treeOpen}
        isNarrow={isNarrow}
        treeCollapsed={treeCollapsed}
        onToggle={toggle}
        onSelect={handleSelect}
      />
      <section className="eb-main">
        <ExampleToolbar
          t={t}
          selected={selected}
          copied={copied}
          pathCopied={pathCopied}
          isNarrow={isNarrow}
          treeOpen={treeOpen}
          treeCollapsed={treeCollapsed}
          debugCollapsed={debugCollapsed}
          hideDebug={hideDebug}
          hideGithub={hideGithub}
          githubUrl={githubUrl}
          onToggleTree={onToggleTree}
          onCopyPath={copyPath}
          onOpenGraph={() => setGraphOpen(true)}
          onToggleDebug={() => setDebugCollapsed((v) => !v)}
          onCopy={copy}
        />
        <CodeViewer fileKey={selected} content={content} target={codeTarget} />
      </section>
      {!hideDebug && projectConfig.debug && (
        <ApiDebugPanel
          lang={lang}
          config={projectConfig.debug}
          endpointMap={projectConfig.endpointMap}
          graphMap={projectConfig.graphMap}
          onOpenCode={openEndpointCode}
          onOpenFile={openGraphNodeFile}
          onOpenMcpCode={openMcpToolCode}
        />
      )}
      {graphOpen && (
        <DependencyGraphModal
          lang={lang}
          graph={projectConfig.graph}
          onClose={() => setGraphOpen(false)}
          onOpenFile={openGraphNodeFile}
        />
      )}
    </div>
  );
}
