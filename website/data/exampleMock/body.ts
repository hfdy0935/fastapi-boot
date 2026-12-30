import { validationFailure } from './http';
import type { MockResponse } from './types';

export type ParseResult<T> = { ok: true; data: T } | { ok: false; response: MockResponse };

// Node 的 JSON.parse 报错文案与 Python json 略有差异，统一成 FastAPI/Pydantic 常见文案
function normalizeJsonError(message: string): string {
  if (/Expected property name|Expected double-quoted property name/.test(message)) {
    return 'Expecting property name enclosed in double quotes';
  }
  if (/Unexpected end of JSON input/.test(message)) return 'Expecting value';
  if (/Expected ',' or '\}'/.test(message) || /Expected ',' or '\]'/.test(message)) {
    return "Expecting ',' delimiter";
  }
  if (/Unexpected token/.test(message)) return 'Expecting value';
  return message;
}

export function parseObjectBody(bodyText: string): ParseResult<Record<string, unknown>> {
  if (!bodyText.trim()) {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['body'], msg: 'Field required', input: null },
      ]),
    };
  }
  let value: unknown;
  try {
    value = JSON.parse(bodyText);
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Invalid JSON';
    const posMatch = rawMessage.match(/position (\d+)/);
    const pos = posMatch ? Number(posMatch[1]) : 0;
    const clean = normalizeJsonError(rawMessage.replace(/ in JSON at position \d+.*$/, ''));
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'json_invalid',
          loc: ['body', pos],
          msg: 'JSON decode error',
          input: {},
          ctx: { error: clean },
        },
      ]),
    };
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      response: validationFailure([
        {
          type: 'model_attributes_type',
          loc: ['body'],
          msg: 'Input should be a valid dictionary or object to extract fields from',
          input: value,
        },
      ]),
    };
  }
  return { ok: true, data: value as Record<string, unknown> };
}
