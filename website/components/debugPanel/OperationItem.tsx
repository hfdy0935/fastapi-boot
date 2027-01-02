import { HoverHint } from '../common/HoverHint';
import { JsonHoverCard } from '../common/JsonHoverCard';
import { highlightJsonLines } from '../exampleBrowser/jsonSyntax';
import type { DebugLabels } from './labels';
import { ParamFields } from './ParamFields';
import type { FormState, Operation } from './types';

type OperationItemProps = {
  op: Operation;
  form: FormState;
  open: boolean;
  isMcpTool: boolean;
  isAuth: boolean;
  labels: DebugLabels;
  onToggle: () => void;
  onChange: (patch: Partial<FormState>) => void;
  onExecute: () => void;
  onOpenCode?: () => void;
};

export function OperationItem({
  op,
  form,
  open,
  isMcpTool,
  isAuth,
  labels,
  onToggle,
  onChange,
  onExecute,
  onOpenCode,
}: OperationItemProps) {
  const pathParams = op.parameters.filter((p) => p.in === 'path');
  const queryParams = op.parameters.filter((p) => p.in === 'query');
  const headerParams = op.parameters.filter((p) => p.in === 'header');

  return (
    <div className={`ed-op${open ? ' is-open' : ''}`}>
      <div className="ed-op-head">
        <button
          type="button"
          className="ed-op-toggle"
          aria-expanded={open}
          onClick={onToggle}
        >
          <span className={`ed-badge ed-m-${op.method.toLowerCase()}`}>
            {op.method.toUpperCase()}
          </span>
          <span className="ed-op-main">
            <HoverHint
              content={op.path}
              className="ed-op-path-wrap"
              onlyWhenOverflow
            >
              <span className="ed-op-path">{op.path}</span>
            </HoverHint>
            <span className="ed-op-sub">
              <HoverHint
                content={op.purpose}
                className="ed-op-purpose-wrap"
                onlyWhenOverflow
              >
                <span className="ed-op-purpose">{op.purpose}</span>
              </HoverHint>
            </span>
          </span>
          {(isAuth || isMcpTool) && (
            <span className="ed-op-tags">
              {isAuth && (
                <HoverHint content={labels.authHint}>
                  <span className="ed-auth-tag">{labels.authTag}</span>
                </HoverHint>
              )}
              {isMcpTool && (
                <span className="ed-mcp-tag">{labels.mcpTag}</span>
              )}
            </span>
          )}
          <span className="ed-op-chevron" aria-hidden="true">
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
        </button>
        {onOpenCode && (
          <HoverHint content={labels.viewCode} className="eb-tip-trigger">
            <button
              type="button"
              className="ed-op-code-btn"
              aria-label={labels.viewCode}
              onClick={onOpenCode}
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
            <ParamFields
              title={labels.pathParams}
              params={pathParams}
              form={form}
              onChange={onChange}
            />
            <ParamFields
              title={labels.queryParams}
              params={queryParams}
              form={form}
              onChange={onChange}
            />
            <ParamFields
              title={labels.headerParams}
              params={headerParams}
              form={form}
              onChange={onChange}
              headerHint={labels.authHeaderHint}
            />

            {op.requestBody && (
              <div className="ed-group">
                <div className="ed-group-title ed-body-type-head">
                  <span>{labels.body}</span>
                  {op.bodySchema && (
                    <JsonHoverCard
                      content="JSON 类型定义"
                      panel={
                        <code>
                          {highlightJsonLines(op.bodySchema).map(
                            (nodes, i) => (
                              <span
                                key={i}
                                className="ed-mcp-schema-line"
                              >
                                {nodes.length > 0 ? nodes : '\u200b'}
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
                        aria-label="JSON 类型定义"
                      >
                        <span className="ed-mcp-obj-q" aria-hidden="true">
                          ?
                        </span>
                      </span>
                    </JsonHoverCard>
                  )}
                </div>
                <textarea
                  className="ed-textarea"
                  spellCheck={false}
                  rows={7}
                  value={form.body}
                  onChange={(e) => onChange({ body: e.target.value })}
                />
              </div>
            )}

            <div className="ed-actions">
              <button
                type="button"
                className="ed-execute"
                disabled={form.loading}
                onClick={onExecute}
              >
                {form.loading && <span className="ed-spinner" aria-hidden="true" />}
                {form.loading ? labels.executing : labels.execute}
              </button>
            </div>

            <div className="ed-response">
              <div className="ed-response-head">
                <span className="ed-group-title">{labels.response}</span>
                {form.status !== null && (
                  <span
                    className={`ed-status-tag${form.status < 400 ? ' is-ok' : ' is-err'}`}
                  >
                    {form.status} {form.statusText}
                  </span>
                )}
              </div>
              {form.error && <span className="ed-error-text">{form.error}</span>}
              {form.response ? (
                <pre className="ed-response-body">{form.response}</pre>
              ) : (
                !form.error && (
                  <div className="ed-no-response">{labels.noResponse}</div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
