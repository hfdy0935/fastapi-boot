import { validationFailure } from './http';
import type { MockResponse } from './types';
import type { ParseResult } from './body';

export function parsePathInt(
  params: Record<string, string>,
  name: string,
): ParseResult<number> {
  const raw = params[name] ?? '';
  const trimmed = raw.trim();
  if (/^[+-]?\d+$/.test(trimmed)) {
    return { ok: true, data: Number(trimmed) };
  }
  return {
    ok: false,
    response: validationFailure([
      {
        type: 'int_parsing',
        loc: ['path', name],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: raw,
      },
    ]),
  };
}

export function requireQueryString(
  params: Record<string, string>,
  name: string,
): { ok: true; value: string } | { ok: false; response: MockResponse } {
  const value = params[name];
  if (value === undefined || value === '') {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['query', name], msg: 'Field required', input: null },
      ]),
    };
  }
  return { ok: true, value };
}
