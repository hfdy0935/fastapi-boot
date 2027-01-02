import { useEffect, useMemo, useRef, useState } from 'react';
import { HoverHint } from './common/HoverHint';
import type { GraphMap } from './dependencyGraph/types';
import type { DebugConfig, EndpointLocation, McpToolConfig } from '../data/exampleProjects';
import { labels } from './debugPanel/labels';
import { OperationItem } from './debugPanel/OperationItem';
import { GroupIcon } from './debugPanel/icons';
import { PanelHeader } from './debugPanel/PanelHeader';
import { TablesBlock } from './debugPanel/TablesBlock';
import {
  McpToolsBlock,
  mcpPropDefaultValue,
  type SchemaProp as McpPropSchema,
} from './debugPanel/McpToolsBlock';
import { McpToolSchemaModal } from './debugPanel/McpToolSchemaModal';
import { buildForms, extractOperations } from './debugPanel/schema';
import type { FormState, Lang, Operation } from './debugPanel/types';
import {
  DEBUG_OPEN_STATE_KEY,
  readStoredOpenState,
  writeStoredOpenState,
} from './exampleBrowser/utils';

// 调试面板持久化的展开状态（刷新页面后恢复）
type DebugPanelOpenState = {
  openKey: string | null;
  expandedTags: string[];
  openMcpTool: string | null;
};

function createAllForms(apps: DebugConfig['apps']): Record<string, FormState> {
  const forms: Record<string, FormState> = {};
  for (const app of apps) {
    Object.assign(forms, buildForms(app.spec, `${app.key} `));
  }
  return forms;
}

function createMcpForms(config: DebugConfig): Record<string, FormState> {
  const forms: Record<string, FormState> = {};
  for (const [appKey, tools] of Object.entries(config.mcpToolsByApp ?? {})) {
    for (const tool of tools) {
      const props =
        (tool.inputSchema?.properties as
          | Record<string, McpPropSchema>
          | undefined) ?? {};
      const required = new Set(
        (tool.inputSchema?.required as string[] | undefined) ?? [],
      );
      const params: Record<string, string> = {};
      for (const [name, schema] of Object.entries(props)) {
        // 必传参数一次性填入与占位符一致的初始值，渲染期不再回填，
        // 用户清空后不会被默认值覆盖
        params[name] = required.has(name)
          ? mcpPropDefaultValue(schema)
          : schema.type === 'object' || schema.properties
            ? mcpPropDefaultValue(schema)
            : '';
      }
      forms[`${appKey}:${tool.name}`] = {
        params,
        body: '',
        loading: false,
        status: null,
        statusText: '',
        response: '',
        error: null,
      };
    }
  }
  return forms;
}

// 把 MCP 工具表单的字符串值按 inputSchema 转成工具参数：
// integer/number -> number，boolean -> boolean，object/array -> 解析 JSON，空串视为未传
function mcpArgs(
  tool: McpToolConfig,
  params: Record<string, string>,
): Record<string, unknown> {
  const props =
    (tool.inputSchema?.properties as
      | Record<string, { type?: string; properties?: unknown }>
      | undefined) ?? {};
  const args: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(params)) {
    if (raw === '') continue;
    const type = props[name]?.type;
    if (type === 'integer' || type === 'number') {
      const value = Number(raw);
      args[name] = Number.isNaN(value) ? raw : value;
    } else if (type === 'boolean') {
      args[name] = raw === 'true';
    } else if (type === 'object' || type === 'array' || props[name]?.properties) {
      try {
        args[name] = JSON.parse(raw);
      } catch {
        args[name] = raw;
      }
    } else {
      args[name] = raw;
    }
  }
  return args;
}

export function ApiDebugPanel({
  lang = 'zh',
  config,
  endpointMap,
  graphMap,
  onOpenCode,
  onOpenFile,
  onOpenMcpCode,
}: {
  lang?: Lang;
  config: DebugConfig;
  // 按接口在源码中的定义顺序展示（与 endpoint_map.json 的键顺序一致）
  endpointMap?: Record<string, Record<string, EndpointLocation>>;
  graphMap?: GraphMap;
  onOpenCode?: (appKey: string, op: Operation) => void;
  onOpenFile?: (file: string, line?: number) => void;
  onOpenMcpCode?: (appKey: string, tool: McpToolConfig) => void;
}) {
  const t = labels[lang];
  const appSections = useMemo(() => {
    const tagOrder = config.tagOrder ?? [];
    const tagIndex = (tag: string) => {
      const idx = tagOrder.indexOf(tag);
      return idx === -1 ? tagOrder.length : idx;
    };
    return config.apps.map((app) => {
      let operations = extractOperations(app.spec);
      const orderKeys = Object.keys(endpointMap?.[app.key] ?? {});
      if (orderKeys.length > 0) {
        const indexOf = (op: Operation) =>
          orderKeys.indexOf(`${op.method.toUpperCase()} ${op.path}`);
        operations = [...operations].sort((a, b) => {
          const ai = indexOf(a);
          const bi = indexOf(b);
          return (ai === -1 ? Number.MAX_SAFE_INTEGER : ai) -
            (bi === -1 ? Number.MAX_SAFE_INTEGER : bi);
        });
      }
      const grouped = new Map<string, Operation[]>();
      for (const op of operations) {
        const tag = op.tags[0] || t.otherGroup;
        const list = grouped.get(tag);
        if (list) list.push(op);
        else grouped.set(tag, [op]);
      }
      const groups = Array.from(grouped, ([tag, ops]) => ({ tag, ops })).sort(
        (a, b) => tagIndex(a.tag) - tagIndex(b.tag),
      );
      return { app, operations, groups };
    });
  }, [config.apps, config.tagOrder, endpointMap, t.otherGroup]);
  const [forms, setForms] = useState<Record<string, FormState>>(() =>
    createAllForms(config.apps),
  );
  // 示例项目的内存状态（书籍、用户、点餐数据）与请求生命周期一致，重置时恢复初始数据
  const mockStateRef = useRef<unknown>(config.createInitialState(lang));
  // 所有接口默认收起，由用户手动展开；刷新页面后从 localStorage 恢复
  const [openKey, setOpenKey] = useState<string | null>(
    () => readStoredOpenState<DebugPanelOpenState>(DEBUG_OPEN_STATE_KEY)?.openKey ?? null,
  );
  // 所有 tag 分组默认折叠
  const [expandedTags, setExpandedTags] = useState<string[]>(
    () => readStoredOpenState<DebugPanelOpenState>(DEBUG_OPEN_STATE_KEY)?.expandedTags ?? [],
  );
  // 每次请求/重置后递增，驱动数据库表读取最新 mock 状态
  const [tableTick, setTableTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [schemaTool, setSchemaTool] = useState<McpToolConfig | null>(null);
  const [openMcpTool, setOpenMcpTool] = useState<string | null>(
    () => readStoredOpenState<DebugPanelOpenState>(DEBUG_OPEN_STATE_KEY)?.openMcpTool ?? null,
  ); // `${appKey}:${toolName}`
  const [mcpForms, setMcpForms] = useState<Record<string, FormState>>(() =>
    createMcpForms(config),
  );

  // 打开状态持久化：刷新页面后仍保持已展开的接口 / tag 分组 / MCP tool
  useEffect(() => {
    writeStoredOpenState(DEBUG_OPEN_STATE_KEY, {
      openKey,
      expandedTags,
      openMcpTool,
    } satisfies DebugPanelOpenState);
  }, [openKey, expandedTags, openMcpTool]);

  // config 变化（切换示例项目）时重置表单；首次挂载跳过，
  // 否则会把刷新后从 localStorage 恢复的展开状态清掉
  const initialConfigRef = useRef(config);
  useEffect(() => {
    if (initialConfigRef.current === config) return;
    initialConfigRef.current = config;
    setForms(createAllForms(config.apps));
    setOpenKey(null);
    setExpandedTags([]);
    setMcpForms(createMcpForms(config));
    setOpenMcpTool(null);
  }, [config]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  const updateForm = (key: string, patch: Partial<FormState>) => {
    setForms((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const toggleTag = (tagKey: string) =>
    setExpandedTags((prev) =>
      prev.includes(tagKey)
        ? prev.filter((item) => item !== tagKey)
        : [...prev, tagKey],
    );

  // 重置：所有参数、请求体、响应与错误信息恢复到内置快照的初始状态，并收起全部分组与接口
  const updateMcpForm = (key: string, patch: Partial<FormState>) => {
    setMcpForms((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const executeMcpTool = async (appKey: string, tool: McpToolConfig) => {
    const key = `${appKey}:${tool.name}`;
    const mcpForm = mcpForms[key];
    if (!mcpForm) return;
    updateMcpForm(key, { loading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (!config.callMcpTool) {
      updateMcpForm(key, {
        loading: false,
        error: 'MCP tool call is not configured',
      });
      return;
    }
    const args = mcpArgs(tool, mcpForm.params);
    const result = config.callMcpTool(
      appKey,
      tool.name,
      args,
      mockStateRef.current,
    );
    // 协议层结果：isError + content，与 HTTP 的 status/detail 区分开。
    // 失败文本已经包含在响应体里，不再写入 error，避免重复展示
    updateMcpForm(key, {
      loading: false,
      status: null,
      statusText: '',
      response: JSON.stringify(result.raw, null, 2),
      error: null,
      isError: result.isError,
    });
    setTableTick((n) => n + 1);
  };

  // 重置只恢复参数与 mock 数据，不收起已打开的接口 / 表 / MCP tool
  const resetForms = () => {
    mockStateRef.current = config.createInitialState(lang);
    setForms(createAllForms(config.apps));
    setMcpForms(createMcpForms(config));
    setTableTick((n) => n + 1);
    showToast(t.resetDone);
  };

  const execute = async (appKey: string, op: Operation) => {
    const key = `${appKey} ${op.method} ${op.path}`;
    const form = forms[key];
    if (!form) return;

    const headers: Record<string, string> = {};
    for (const p of op.parameters) {
      if (p.in === 'header') {
        const value = form.params[p.name];
        if (value) headers[p.name] = value;
      }
    }

    updateForm(key, { loading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const mocked = config.mockRequest(
      appKey,
      op.method,
      op.path,
      form.params,
      form.body,
      mockStateRef.current,
      headers,
      lang,
    );
    updateForm(key, {
      loading: false,
      status: mocked.status,
      statusText: mocked.statusText,
      response: mocked.body,
      error: null,
    });
    // mock handler 原地修改了内存状态（插入/删除/更新），刷新表浏览
    setTableTick((n) => n + 1);
  };

  return (
    <aside className="ed" id="eb-debug-panel" aria-label={t.title}>
      <PanelHeader onReset={resetForms} labels={t} />

      <div className="ed-body">
        {appSections.map(({ app, operations, groups }) => {
          const en = lang === 'en' ? config.en?.[app.key] : undefined;
          const appAnchor = graphMap?.nodes[`__app__:${app.key}`];
          return (
            <section className="ed-app-section" key={app.key}>
              <div className="ed-app-head">
                <span className="ed-app-title">
                  {config.apps.length > 1 ? app.label : 'app'}
                </span>
                {appAnchor && onOpenFile && (
                  <HoverHint content={t.viewCode} className="eb-tip-trigger">
                    <button
                      type="button"
                      className="ed-op-code-btn ed-app-code-btn"
                      aria-label={t.viewCode}
                      onClick={() => onOpenFile(appAnchor.file, appAnchor.line)}
                    >
                      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                          d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9 3.5l-2 9"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </HoverHint>
                )}
              </div>
              <div className="ed-count ed-app-count">
                {t.endpointCount(operations.length)}
              </div>
              <div className="ed-tag-list">
                {groups.map(({ tag, ops }) => {
                  const tagKey = `${app.key}::${tag}`;
                  const isOpen = expandedTags.includes(tagKey);
                  return (
                    <div
                      key={tagKey}
                      className={`ed-tag-group${isOpen ? ' is-open' : ''}`}
                    >
                      <button
                        type="button"
                        className="ed-tag-toggle"
                        aria-expanded={isOpen}
                        onClick={() => toggleTag(tagKey)}
                      >
                        <span className="ed-chevron" aria-hidden="true">
                          <svg viewBox="0 0 16 16" fill="none">
                            <path
                              d="M6 4l4 4-4 4"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span className="ed-tag-icon" aria-hidden="true">
                          <GroupIcon tag={tag} />
                        </span>
                        <span className="ed-tag-title">
                          {en?.tags?.[tag] ?? tag}
                        </span>
                        <span className="ed-tag-count">{ops.length}</span>
                      </button>
                      <div className="ed-collapse">
                        <div className="ed-collapse-inner">
                          <div className="ed-tag-ops">
                            {ops.map((op) => {
                              const key = `${app.key} ${op.method} ${op.path}`;
                              const form = forms[key];
                              if (!form) return null;
                              const purposeKey = `${op.method.toUpperCase()} ${op.path}`;
                              const displayOp = en?.purposes?.[purposeKey]
                                ? { ...op, purpose: en.purposes[purposeKey] }
                                : op;
                              return (
                                <OperationItem
                                  key={key}
                                  op={displayOp}
                                  form={form}
                                  open={openKey === key}
                                  isMcpTool={
                                    config.mcpToolKeys[app.key]?.has(
                                      `${op.method.toUpperCase()} ${op.path}`,
                                    ) ?? false
                                  }
                                  isAuth={op.parameters.some(
                                    (p) =>
                                      p.in === 'header' &&
                                      p.name.toLowerCase() === 'authorization',
                                  )}
                                  labels={t}
                                  onToggle={() =>
                                    setOpenKey(openKey === key ? null : key)
                                  }
                                  onChange={(patch) => updateForm(key, patch)}
                                  onExecute={() => execute(app.key, op)}
                                  onOpenCode={
                                    onOpenCode
                                      ? () => onOpenCode(app.key, op)
                                      : undefined
                                  }
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <TablesBlock
                key={app.key}
                tables={config.tablesByApp?.[app.key] ?? []}
                state={mockStateRef.current}
                tick={tableTick}
                labels={t}
                storageKey={`${DEBUG_OPEN_STATE_KEY}:tables:${app.key}`}
              />
              <McpToolsBlock
                key={`${app.key}-mcp`}
                tools={config.mcpToolsByApp?.[app.key] ?? []}
                labels={t}
                openTool={openMcpTool}
                onToggle={(tool) => {
                  const key = `${app.key}:${tool.name}`;
                  setOpenMcpTool((prev) => (prev === key ? null : key));
                }}
                openKeyPrefix={`${app.key}:`}
                onOpenSchema={setSchemaTool}
                onOpenCode={
                  onOpenMcpCode
                    ? (tool) => onOpenMcpCode(app.key, tool)
                    : undefined
                }
                form={(tool) => mcpForms[`${app.key}:${tool.name}`]}
                onChange={(tool, patch) =>
                  updateMcpForm(`${app.key}:${tool.name}`, patch)
                }
                onExecute={(tool) => executeMcpTool(app.key, tool)}
              />
            </section>
          );
        })}
      </div>

      {schemaTool && (
        <McpToolSchemaModal
          tool={schemaTool}
          labels={t}
          onClose={() => setSchemaTool(null)}
        />
      )}

      {toast && (
        <div className="ed-toast" role="status">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M3.5 8.5l3 3 6-7"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {toast}
        </div>
      )}
    </aside>
  );
}
