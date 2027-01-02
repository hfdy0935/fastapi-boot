import { HoverHint } from '../common/HoverHint';
import type { FormState, Param } from './types';

const AUTH_PREFIX = 'Bearer ';

// OpenAPI 参数类型（与 MCP 工具参数一样显示在参数名后）
function paramType(p: Param): string | null {
  const type = p.schema?.type;
  if (typeof type === 'string' && type) return type;
  if (Array.isArray(p.schema?.anyOf) || Array.isArray(p.schema?.oneOf)) {
    const variants = (p.schema?.anyOf ?? p.schema?.oneOf) as { type?: string }[];
    const first = variants.find((v) => typeof v?.type === 'string' && v.type !== 'null');
    if (first?.type) return first.type;
  }
  return null;
}

export function ParamFields({
  title,
  params,
  form,
  onChange,
  headerHint,
}: {
  title: string;
  params: Param[];
  form: FormState;
  onChange: (patch: Partial<FormState>) => void;
  headerHint?: string;
}) {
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
              {paramType(p) && (
                <span className="ed-field-type">{paramType(p)}</span>
              )}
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
