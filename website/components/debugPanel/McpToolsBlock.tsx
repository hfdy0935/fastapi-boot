import type { McpToolConfig } from '../../data/exampleProjects';
import { HoverHint } from '../common/HoverHint';
import { JsonHoverCard } from '../common/JsonHoverCard';
import { highlightJsonLines } from '../exampleBrowser/jsonSyntax';
import { McpToolIcon } from './icons';
import type { DebugLabels } from './labels';
import type { FormState } from './types';

type McpToolsBlockProps = {
  tools: McpToolConfig[];
  labels: DebugLabels;
  onOpenSchema: (tool: McpToolConfig) => void;
  onToggle: (tool: McpToolConfig) => void;
  openTool: string | null;
  openKeyPrefix?: string;
  onOpenCode?: (tool: McpToolConfig) => void;
  form: (tool: McpToolConfig) => FormState;
  onChange: (tool: McpToolConfig, patch: Partial<FormState>) => void;
  onExecute: (tool: McpToolConfig) => void;
};

export type SchemaProp = {
  type?: string;
  description?: string;
  properties?: Record<string, SchemaProp>;
  items?: SchemaProp;
  required?: string[];
  enum?: unknown[];
};

function defaultFromSchema(schema: SchemaProp | undefined): unknown {
  if (!schema) return undefined;
  if (schema.type === 'integer' || schema.type === 'number') return 1;
  if (schema.type === 'boolean') return true;
  if (schema.type === 'array') {
    return schema.items ? [defaultFromSchema(schema.items)] : [];
  }
  if (schema.type === 'object' || schema.properties) {
    const out: Record<string, unknown> = {};
    for (const [key, prop] of Object.entries(schema.properties ?? {})) {
      if (prop.type === 'integer' || prop.type === 'number') out[key] = 1;
      else if (prop.type === 'boolean') out[key] = true;
      else if (prop.type === 'array') out[key] = prop.items ? [1] : [];
      else out[key] = '';
    }
    return out;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0];
  }
  return undefined;
}

// object 类型悬浮提示：展示该参数格式化（4 空格缩进）的 JSON Schema 类型定义
function objectTypeHint(schema: SchemaProp | undefined): string {
  if (!schema) return 'object';
  const json = JSON.stringify(schema, null, 4);
  return json.length > 2000 ? `${json.slice(0, 2000)}\n…` : json;
}

// 与 JSON Schema 弹窗一致：逐行语法高亮
function objectTypeHighlight(schema: SchemaProp | undefined) {
  return highlightJsonLines(schema ?? {});
}

function objectTypeLabel(schema: SchemaProp | undefined): string {
  if (!schema) return 'object';
  if (schema.type === 'object' || schema.properties) return 'object';
  return schema.type ?? 'object';
}

// 各类型参数的默认值：占位符与必传参数初值共用同一实现。
// object 默认值格式化为多行 JSON，便于阅读与编辑
export function mcpPropDefaultValue(
  schema: SchemaProp | undefined,
): string {
  const def = defaultFromSchema(schema);
  if (def !== undefined) {
    return schema?.type === 'object' || schema?.properties
      ? JSON.stringify(def, null, 4)
      : String(def);
  }
  if (schema?.type === 'string' || !schema?.type) return 'string';
  return '';
}

export function McpToolsBlock({
  tools,
  labels,
  onOpenSchema,
  onToggle,
  openTool,
  openKeyPrefix = '',
  onOpenCode,
  form,
  onChange,
  onExecute,
}: McpToolsBlockProps) {
  if (tools.length === 0) return null;
  return (
    <div className="ed-mcp-tools">
      <div className="ed-count ed-mcp-tool-count">
        {labels.mcpToolCount(tools.length)}
      </div>
      {tools.map((tool) => {
        const isOpen = openTool === `${openKeyPrefix}${tool.name}`;
        const props = tool.inputSchema?.properties as
          | Record<string, SchemaProp>
          | undefined;
        const required = new Set(
          (tool.inputSchema?.required as string[] | undefined) ?? [],
        );
        const paramNames = props ? Object.keys(props) : [];
        const toolForm = form(tool);
        const setParam = (name: string, value: string) =>
          onChange(tool, { params: { ...toolForm.params, [name]: value } });
        return (
          <div
            key={tool.name}
            className={`ed-mcp-tool${isOpen ? ' is-open' : ''}`}
          >
            <div className="ed-mcp-tool-head">
              <button
                type="button"
                className="ed-mcp-tool-toggle"
                aria-expanded={isOpen}
                onClick={() => onToggle(tool)}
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
                <span className="ed-mcp-tool-icon" aria-hidden="true">
                  <McpToolIcon />
                </span>
                <span className="ed-op-main">
                  <HoverHint
                    content={tool.name}
                    className="ed-op-path-wrap"
                    onlyWhenOverflow
                  >
                    <span className="ed-mcp-tool-name">{tool.name}</span>
                  </HoverHint>
                  {tool.description && (
                    <span className="ed-op-sub">
                      <HoverHint
                        content={tool.description}
                        className="ed-op-purpose-wrap"
                        onlyWhenOverflow
                      >
                        <span className="ed-op-purpose">
                          {tool.description}
                        </span>
                      </HoverHint>
                    </span>
                  )}
                </span>
              </button>
              <HoverHint content={labels.mcpToolSchema} className="eb-tip-trigger">
                <button
                  type="button"
                  className="ed-mcp-tool-btn ed-op-code-btn"
                  aria-label={labels.mcpToolSchema}
                  onClick={() => onOpenSchema(tool)}
                >
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M6 2.5C4.5 2.5 4.5 4 4.5 5.5C4.5 7 3.5 8 2.5 8c1 0 2 1 2 2.5S4.5 13.5 6 13.5M10 2.5c1.5 0 1.5 1.5 1.5 3 0 1.5 1 2.5 2 2.5-1 0-2 1-2 2.5s0 3-1.5 3"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </HoverHint>
              {onOpenCode && (
                <HoverHint content={labels.viewCode} className="eb-tip-trigger">
                  <button
                    type="button"
                    className="ed-op-code-btn ed-mcp-code-btn"
                    aria-label={labels.viewCode}
                    onClick={() => onOpenCode(tool)}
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
            <div className="ed-collapse">
              <div className="ed-collapse-inner">
                <div className="ed-op-body">
                  {paramNames.length > 0 && (
                    <div className="ed-group">
                      <div className="ed-group-title">
                        {labels.mcpToolParams}
                      </div>
                      {paramNames.map((name) => {
                        const isObject =
                          props?.[name]?.type === 'object' ||
                          Boolean(props?.[name]?.properties);
                        return isObject ? (
                          <div key={name} className="ed-group">
                            <div className="ed-group-title ed-mcp-obj-head">
                              <span className="ed-mcp-obj-title">
                                {name}
                                {required.has(name) && <em>*</em>}
                                <JsonHoverCard
                                  content={`${objectTypeLabel(props?.[name])} 类型定义`}
                                  panel={
                                    <code>
                                      {objectTypeHighlight(props?.[name]).map(
                                        (nodes, i) => (
                                          <span
                                            key={i}
                                            className="ed-mcp-schema-line"
                                          >
                                            {nodes.length > 0
                                              ? nodes
                                              : '\u200b'}
                                          </span>
                                        ),
                                      )}
                                    </code>
                                  }
                                  panelClassName="ed-mcp-obj-card"
                                >
                                  <span
                                    className="ed-field-type ed-mcp-obj-type"
                                    tabIndex={0}
                                    role="button"
                                    aria-label={objectTypeHint(props?.[name])}
                                  >
                                    {objectTypeLabel(props?.[name])}
                                    <span className="ed-mcp-obj-q" aria-hidden="true">
                                      ?
                                    </span>
                                  </span>
                                </JsonHoverCard>
                              </span>
                              <button
                                type="button"
                                className="ed-mcp-format-btn"
                                onClick={() => {
                                  const raw = toolForm.params[name] ?? '';
                                  try {
                                    const parsed = JSON.parse(raw);
                                    setParam(
                                      name,
                                      JSON.stringify(parsed, null, 4),
                                    );
                                  } catch {
                                    // 非法 JSON 时保持原样，不打断编辑
                                  }
                                }}
                              >
                                {labels.mcpToolFormat}
                              </button>
                            </div>
                            <div className="ed-mcp-obj-body">
                              <textarea
                                className="ed-textarea ed-mcp-obj-textarea"
                                spellCheck={false}
                                rows={8}
                                value={toolForm.params[name] ?? ''}
                                onChange={(e) =>
                                  setParam(name, e.target.value)
                                }
                              />
                            </div>
                          </div>
                        ) : (
                          <div key={name} className="ed-field">
                            <span className="ed-field-name">
                              {name}
                              {required.has(name) && <em>*</em>}
                              {props?.[name]?.type && (
                                <span className="ed-field-type">
                                  {props[name].type}
                                </span>
                              )}
                            </span>
                            <span className="ed-input">
                              <input
                                type="text"
                                value={toolForm.params[name] ?? ''}
                                spellCheck={false}
                                onChange={(e) =>
                                  setParam(name, e.target.value)
                                }
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="ed-actions">
                    <button
                      type="button"
                      className="ed-execute"
                      disabled={toolForm.loading}
                      onClick={() => onExecute(tool)}
                    >
                      {toolForm.loading
                        ? labels.executing
                        : labels.mcpToolExecute}
                    </button>
                  </div>
                  <div className="ed-response">
                    <div className="ed-response-head">
                      <span className="ed-group-title">{labels.response}</span>
                      {toolForm.status !== null && (
                        <span
                          className={`ed-status-tag${toolForm.status < 400 ? ' is-ok' : ' is-err'}`}
                        >
                          {toolForm.status} {toolForm.statusText}
                        </span>
                      )}
                      {toolForm.status === null &&
                        toolForm.isError !== undefined && (
                          <span
                            className={`ed-status-tag${toolForm.isError ? ' is-err' : ' is-ok'}`}
                          >
                            {toolForm.isError
                              ? labels.mcpToolError
                              : labels.mcpToolSuccess}
                          </span>
                        )}
                    </div>
                    {toolForm.error && (
                      <span className="ed-error-text">{toolForm.error}</span>
                    )}
                    {toolForm.response ? (
                      <pre className="ed-response-body">
                        {toolForm.response}
                      </pre>
                    ) : (
                      !toolForm.error && (
                        <div className="ed-no-response">
                          {labels.mcpToolNoResponse}
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
