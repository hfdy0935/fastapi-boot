import { validationFailure } from '../http';
import type { ValidationIssue } from '../types';
import { parseObjectBody, type ParseResult } from '../body';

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
  bound?: { gt?: number; ge?: number },
): number | undefined {
  if (!(field in body)) {
    issues.push({ type: 'missing', loc: ['body', field], msg: 'Field required', input: body });
    return undefined;
  }
  const value = body[field];
  let num: number | undefined;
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
    num = value;
  } else if (typeof value === 'boolean') {
    num = value ? 1 : 0;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      num = Number(trimmed);
    } else {
      issues.push({
        type: 'int_parsing',
        loc: ['body', field],
        msg: 'Input should be a valid integer, unable to parse string as an integer',
        input: value,
      });
      return undefined;
    }
  } else {
    issues.push({
      type: 'int_type',
      loc: ['body', field],
      msg: 'Input should be a valid integer',
      input: value,
    });
    return undefined;
  }
  if (bound?.gt !== undefined && !(num > bound.gt)) {
    issues.push({
      type: 'greater_than',
      loc: ['body', field],
      msg: `Input should be greater than ${bound.gt}`,
      input: value,
      ctx: { gt: bound.gt },
    });
    return undefined;
  }
  if (bound?.ge !== undefined && !(num >= bound.ge)) {
    issues.push({
      type: 'greater_than_equal',
      loc: ['body', field],
      msg: `Input should be greater than or equal to ${bound.ge}`,
      input: value,
      ctx: { ge: bound.ge },
    });
    return undefined;
  }
  return num;
}

export function parseUserCreate(bodyText: string): ParseResult<{ name: string; phone: string }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 20);
  const phone = validateString(body, 'phone', issues);
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return { ok: true, data: { name: name as string, phone: phone as string } };
}

export function parseDishCreate(
  bodyText: string,
): ParseResult<{ name: string; price: number; stock: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const name = validateString(body, 'name', issues, 50);
  const price = validateInt(body, 'price', issues, { gt: 0 });
  const stock = validateInt(body, 'stock', issues, { ge: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: { name: name as string, price: price as number, stock: stock as number },
  };
}

export function parseOrderCreate(
  bodyText: string,
): ParseResult<{ user_id: number; dish_id: number; quantity: number }> {
  const parsed = parseObjectBody(bodyText);
  if (!parsed.ok) return parsed;
  const body = parsed.data;
  const issues: ValidationIssue[] = [];
  const userId = validateInt(body, 'user_id', issues);
  const dishId = validateInt(body, 'dish_id', issues);
  const quantity = validateInt(body, 'quantity', issues, { gt: 0 });
  if (issues.length > 0) return { ok: false, response: validationFailure(issues) };
  return {
    ok: true,
    data: {
      user_id: userId as number,
      dish_id: dishId as number,
      quantity: quantity as number,
    },
  };
}
