import type { MockLang, MockResponse, ValidationIssue } from './types';

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

export function respond(status: number, data: unknown): MockResponse {
  return {
    status,
    statusText: STATUS_TEXT[status] ?? 'OK',
    body: JSON.stringify(data, null, 2),
  };
}

export function validationFailure(issues: ValidationIssue[]): MockResponse {
  return respond(422, { detail: issues });
}

export function notFound(detail = 'Not Found'): MockResponse {
  return respond(404, { detail });
}

export function baseResp(data: unknown): MockResponse {
  return respond(200, { code: 200, msg: '请求成功', data });
}

// 英文页面把通用成功提示本地化，其余字段保持与后端一致
export function localizeResponse(response: MockResponse, lang: MockLang): MockResponse {
  if (lang !== 'en' || !response.body) return response;
  try {
    const data: unknown = JSON.parse(response.body);
    if (
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as Record<string, unknown>).msg === '请求成功'
    ) {
      return {
        ...response,
        body: JSON.stringify(
          { ...(data as Record<string, unknown>), msg: 'success' },
          null,
          2,
        ),
      };
    }
  } catch {
    // 非 JSON 响应原样返回
  }
  return response;
}
