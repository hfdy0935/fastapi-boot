import { METHODS } from './constants';
import type { FormState, Operation, Param, RequestBody, Spec } from './types';

function resolveSchema(
  schema: Record<string, unknown> | undefined,
  schemas: Record<string, Record<string, unknown>>,
  depth = 0,
): Record<string, unknown> | undefined {
  if (!schema || depth > 5) return undefined;
  if (typeof schema.$ref === 'string') {
    const name = schema.$ref.split('/').pop() ?? '';
    return resolveSchema(schemas[name], schemas, depth + 1);
  }
  return schema;
}

function exampleFromSchema(
  schema: Record<string, unknown> | undefined,
  schemas: Record<string, Record<string, unknown>>,
  depth = 0,
): unknown {
  const s = resolveSchema(schema, schemas, depth);
  if (!s || depth > 5) return undefined;
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (Array.isArray(s.anyOf) && s.anyOf.length > 0) {
    return exampleFromSchema(s.anyOf[0] as Record<string, unknown>, schemas, depth + 1);
  }
  if (Array.isArray(s.oneOf) && s.oneOf.length > 0) {
    return exampleFromSchema(s.oneOf[0] as Record<string, unknown>, schemas, depth + 1);
  }
  if (s.type === 'object' || s.properties) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries((s.properties ?? {}) as Record<string, unknown>)) {
      out[key] = exampleFromSchema(value as Record<string, unknown>, schemas, depth + 1);
    }
    return out;
  }
  if (s.type === 'array') {
    return [exampleFromSchema(s.items as Record<string, unknown>, schemas, depth + 1)];
  }
  switch (s.type) {
    case 'integer':
      return 1;
    case 'number':
      return 1.0;
    case 'boolean':
      return true;
    case 'string':
      return Array.isArray(s.enum) ? s.enum[0] : 'string';
    default:
      return undefined;
  }
}

function paramDefaultValue(p: Param): string {
  const schemaExamples = p.schema?.examples as
    | Record<string, { value?: unknown }>
    | undefined;
  const example =
    p.example ??
    p.schema?.example ??
    p.schema?.default ??
    (p.examples ? Object.values(p.examples)[0]?.value : undefined) ??
    (schemaExamples ? Object.values(schemaExamples)[0]?.value : undefined);
  if (example !== undefined) return String(example);
  // Header 参数默认留空，便于演示鉴权缺失/非法场景
  if (p.in === 'header') return '';
  const type = p.schema?.type;
  if (type === 'integer' || type === 'number') return '1';
  if (type === 'boolean') return 'true';
  return 'string';
}

function bodySchema(op: Operation): Record<string, unknown> | undefined {
  const content = op.requestBody?.content ?? {};
  const json = content['application/json'] ?? Object.values(content)[0];
  return json?.schema as Record<string, unknown> | undefined;
}

export function extractOperations(spec: Spec): Operation[] {
  const schemas = spec.components?.schemas ?? {};
  const ops: Operation[] = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      const raw = item[method] as Record<string, unknown> | undefined;
      if (!raw) continue;
      const description = ((raw.description as string | undefined) ?? '').trim();
      const summary = (raw.summary as string) || (raw.operationId as string) || path;
      const tags = Array.isArray(raw.tags) ? (raw.tags as string[]) : [];
      const requestBody = raw.requestBody as RequestBody | undefined;
      const rawBodySchema = bodySchema({ requestBody } as Operation);
      ops.push({
        method,
        path,
        summary,
        description,
        // 优先使用 Python docstring 生成的首行 description，缺失时回退到 summary
        purpose: description.split('\n')[0].trim() || summary,
        tags,
        parameters: ((raw.parameters as Param[] | undefined) ?? []).filter(
          (p) => p.in === 'path' || p.in === 'query' || p.in === 'header',
        ),
        requestBody,
        bodySchema: resolveSchema(rawBodySchema, schemas),
      });
    }
  }
  return ops;
}

export function buildForms(data: Spec, keyPrefix = ''): Record<string, FormState> {
  const schemas = data.components?.schemas ?? {};
  const nextForms: Record<string, FormState> = {};
  for (const op of extractOperations(data)) {
    const params: Record<string, string> = {};
    for (const p of op.parameters) params[p.name] = paramDefaultValue(p);
    let body = '';
    const schema = bodySchema(op);
    if (schema) {
      const example = exampleFromSchema(schema, schemas);
      if (example !== undefined) body = JSON.stringify(example, null, 2);
    }
    nextForms[`${keyPrefix}${op.method} ${op.path}`] = {
      params,
      body,
      loading: false,
      status: null,
      statusText: '',
      response: '',
      error: null,
    };
  }
  return nextForms;
}
