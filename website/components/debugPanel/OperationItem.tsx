import { HoverHint } from './HoverHint';
import type { DebugLabels } from './labels';
import type { FormState, Operation, Param } from './types';

const AUTH_PREFIX = 'Bearer ';

type ParamFieldsProps = {
  title: string;
  params: Param[];
  form: FormState;
  onChange: (patch: Partial<FormState>) => void;
  headerHint?: string;
};

function ParamFields({ title, params, form, onChange, headerHint }: ParamFieldsProps) {
  if (params.length === 0) return null;
  const setValue = (name: string, value: string) => {
    onChange({ params: { ...form.params, [name]: value } });
  };
  return (
    <div className="ed-group">
      <div className="ed-group-title">{title}</div>
      {params.map((p) => {
        const isAuthHeader =
          p.in === 'header' && p.name.toLowerCase() === 'authorization';
        const rawValue = form.params[p.name] ?? '';
        const authId = rawValue.startsWith(AUTH_PREFIX)
          ? rawValue.slice(AUTH_PREFIX.length)
          : rawValue;
        return (
          <div key={p.name} className="ed-field">
            <span className="ed-field-name">
              {p.name}
              {p.required && <em>*</em>}
              {isAuthHeader && headerHint && (
                <HoverHint content={headerHint}>
                  <span className="ed-field-hint" tabIndex={0} role="button">
                    ?
                  </span>
                </HoverHint>
              )}
            </span>
            {isAuthHeader ? (
              <span className="ed-input ed-auth-input">
                <span className="ed-auth-prefix">Bearer</span>
                <input
                  type="text"
                  value={authId}
                  placeholder="1"
                  spellCheck={false}
                  onChange={(e) => setValue(p.name, AUTH_PREFIX + e.target.value)}
                />
              </span>
            ) : (
              <span className="ed-input">
                <input
                  type="text"
                  value={rawValue}
                  spellCheck={false}
                  onChange={(e) => setValue(p.name, e.target.value)}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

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
                <HoverHint content={labels.mcpToolHint}>
                  <span className="ed-mcp-tag">{labels.mcpTag}</span>
                </HoverHint>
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
          <button
            type="button"
            className="ed-op-code-btn"
            title={labels.viewCode}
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
                <div className="ed-group-title">{labels.body}</div>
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
