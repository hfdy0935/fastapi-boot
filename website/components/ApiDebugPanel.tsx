import { useEffect, useMemo, useRef, useState } from 'react';
import type { DebugConfig } from './exampleProjects';
import { labels } from './debugPanel/labels';
import { OperationItem } from './debugPanel/OperationItem';
import { GroupIcon } from './debugPanel/icons';
import { PanelHeader } from './debugPanel/PanelHeader';
import { TablesBlock } from './debugPanel/TablesBlock';
import { buildForms, extractOperations } from './debugPanel/schema';
import type { FormState, Lang, Operation } from './debugPanel/types';

export function ApiDebugPanel({
  lang = 'zh',
  config,
  onOpenCode,
}: {
  lang?: Lang;
  config: DebugConfig;
  onOpenCode?: (appKey: string, op: Operation) => void;
}) {
  const t = labels[lang];
  const [appKey, setAppKey] = useState<string>(config.apps[0].key);
  const currentApp = config.apps.find((app) => app.key === appKey) ?? config.apps[0];
  // 文档站全程使用内置 OpenAPI 快照，不发起真实后端请求
  const spec = currentApp.spec;
  const operations = useMemo(() => extractOperations(spec), [spec]);
  const groups = useMemo(() => {
    const grouped = new Map<string, Operation[]>();
    for (const op of operations) {
      const tag = op.tags[0] || t.otherGroup;
      const list = grouped.get(tag);
      if (list) list.push(op);
      else grouped.set(tag, [op]);
    }
    const order = config.tagOrder ?? [];
    const indexOf = (tag: string) => {
      const idx = order.indexOf(tag);
      return idx === -1 ? order.length : idx;
    };
    return Array.from(grouped, ([tag, ops]) => ({ tag, ops })).sort(
      (a, b) => indexOf(a.tag) - indexOf(b.tag),
    );
  }, [operations, t.otherGroup, config.tagOrder]);

  const [forms, setForms] = useState<Record<string, FormState>>(() =>
    buildForms(config.apps[0].spec),
  );
  // 示例项目的内存状态（书籍、用户、点餐数据）与请求生命周期一致，重置时恢复初始数据
  const mockStateRef = useRef<unknown>(config.createInitialState(lang));
  // 英文页面：分组名与接口描述映射（OpenAPI 快照本身为中文）
  const en = lang === 'en' ? config.en?.[appKey] : undefined;
  // 所有接口默认收起，由用户手动展开
  const [openKey, setOpenKey] = useState<string | null>(null);
  // 所有 tag 分组默认折叠
  const [expandedTags, setExpandedTags] = useState<string[]>([]);
  // 每次请求/重置后递增，驱动数据库表读取最新 mock 状态
  const [tableTick, setTableTick] = useState(0);
  const tables = config.tablesByApp?.[appKey] ?? [];
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  // 切换应用时重建表单，接口与分组保持全部收起
  useEffect(() => {
    setForms(buildForms(spec));
    setOpenKey(null);
    setExpandedTags([]);
  }, [spec, config]);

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

  const toggleTag = (tag: string) =>
    setExpandedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );

  // 重置：所有参数、请求体、响应与错误信息恢复到内置快照的初始状态，并收起全部分组与接口
  const resetForms = () => {
    mockStateRef.current = config.createInitialState(lang);
    setForms(buildForms(spec));
    setOpenKey(null);
    setExpandedTags([]);
    setTableTick((n) => n + 1);
    showToast(t.resetDone);
  };

  const execute = async (op: Operation) => {
    const key = `${op.method} ${op.path}`;
    const form = forms[key];
    if (!form) return;

    if (form.body.trim()) {
      try {
        JSON.parse(form.body);
      } catch {
        updateForm(key, { error: t.invalidJson });
        return;
      }
    }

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
      <PanelHeader
        apps={config.apps}
        appKey={appKey}
        onAppChange={setAppKey}
        onReset={resetForms}
        labels={t}
      />

      <div className="ed-body">
        <div className="ed-count">{t.endpointCount(operations.length)}</div>
        <div className="ed-tag-list">
          {groups.map(({ tag, ops }) => {
            const isOpen = expandedTags.includes(tag);
            return (
              <div
                key={tag}
                className={`ed-tag-group${isOpen ? ' is-open' : ''}`}
              >
                <button
                  type="button"
                  className="ed-tag-toggle"
                  aria-expanded={isOpen}
                  onClick={() => toggleTag(tag)}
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
                  <span className="ed-tag-title">{en?.tags?.[tag] ?? tag}</span>
                  <span className="ed-tag-count">{ops.length}</span>
                </button>
                <div className="ed-collapse">
                  <div className="ed-collapse-inner">
                    <div className="ed-tag-ops">
                      {ops.map((op) => {
                        const key = `${op.method} ${op.path}`;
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
                              config.mcpToolKeys[appKey]?.has(
                                `${op.method.toUpperCase()} ${op.path}`,
                              ) ?? false
                            }
                            isAuth={op.parameters.some(
                              (p) =>
                                p.in === 'header' &&
                                p.name.toLowerCase() === 'authorization',
                            )}
                            labels={t}
                            onToggle={() => setOpenKey(openKey === key ? null : key)}
                            onChange={(patch) => updateForm(key, patch)}
                            onExecute={() => execute(op)}
                            onOpenCode={
                              onOpenCode ? () => onOpenCode(appKey, op) : undefined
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
          key={appKey}
          tables={tables}
          state={mockStateRef.current}
          tick={tableTick}
          labels={t}
        />
      </div>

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
