import { validationFailure } from './http';
import type { BookDTO, MockResponse, UserDTO, ValidationIssue } from './types';

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: MockResponse };

function parseObjectBody(bodyText: string): ParseResult<Record<string, unknown>> {
  if (!bodyText.trim()) {
    return {
      ok: false,
      response: validationFailure([
        { type: 'missing', loc: ['body'], msg: 'Field required', input: null },
      ]),
    };
  }
  const value: unknown = JSON.parse(bodyText);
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

function validateString(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
  maxLength?: number,
): string | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value !== 'string') {
    issues.push({
      type: 'string_type',
      loc: ['body', field],
      msg: 'Input should be a valid string',
      input: value,
    });
    return undefined;
  }
  if (maxLength !== undefined && value.length > maxLength) {
    issues.push({
      type: 'string_too_long',
      loc: ['body', field],
      msg: `String should have at most ${maxLength} characters`,
      input: value,
      ctx: { max_length: maxLength },
    });
    return undefined;
  }
  return value;
}

function validateInt(
  body: Record<string, unknown>,
  field: string,
  issues: ValidationIssue[],
): number | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      issues.push({
        type: 'int_from_float',
        loc: ['body', field],
        msg: 'Input should be a valid integer, got a number with a fractional part',
        input: value,
      });
      return undefined;
    }
    return value;
  }
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) return Number(trimmed);
    issues.push({
      type: 'int_parsing',
      loc: ['body', field],
      msg: 'Input should be a valid integer, unable to parse string as an integer',
      input: value,
    });
    return undefined;
  }
  issues.push({
    type: 'int_type',
    loc: ['body', field],
    msg: 'Input should be a valid integer',
    input: value,
  });
  return undefined;
}

function validatePrice(
  body: Record<string, unknown>,
  issues: ValidationIssue[],
): number | undefined {
  if (!('price' in body)) {
    issues.push({ type: 'missing', loc: ['body', 'price'], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body.price;
  let num: number | undefined;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'boolean') {
    num = value ? 1 : 0;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      num = Number(trimmed);
    } else if (trimmed !== '' && Number.isFinite(Number(trimmed))) {
      num = Number(trimmed);
    } else {
      issues.push({
        type: 'int_parsing',
        loc: ['body', 'price', 'int'],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: value,
      });
      issues.push({
        type: 'float_parsing',
        loc: ['body', 'price', 'float'],
        msg: 'Input should be a valid number, unable to parse string as a number',
        input: value,
      });
      return undefined;
    }
  } else {
    issues.push({
      type: 'int_type',
      loc: ['body', 'price', 'int'],
      msg: 'Input should be a valid integer',
      input: value,
    });
    issues.push({
      type: 'float_type',
      loc: ['body', 'price', 'float'],
      msg: 'Input should be a valid number',
      input: value,
    });
    return undefined;
  }
  if (!(num > 0)) {
    issues.push({
      type: 'greater_than',
      loc: ['body', 'price'],
      msg: 'Input should be greater than 0',
      input: value,
      ctx: { gt: 0 },
    });
    return undefined;
  }
  return num;
}

export function parseBookDTO(bodyText: string): ParseResult<BookDTO> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 10);
  const author = validateString(body, 'author', issues);
  const price = validatePrice(body, issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { name: name as string, author: author as string, price: price as number } };
}

export function parseUserDTO(bodyText: string): ParseResult<UserDTO> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const id = validateInt(body, 'id', issues);
  const name = validateString(body, 'name', issues);
  const age = validateInt(body, 'age', issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { id: id as number, name: name as string, age: age as number } };
}
