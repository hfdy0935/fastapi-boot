import { localizeResponse, respond } from '../http';
import type { MockLang, MockResponse } from '../types';
import type { OrderMockState } from './state';
import { ROUTES } from './routes';

export { createInitialOrderMockState } from './state';
export type { OrderMockState } from './state';

export function orderMockRequest(
  method: string,
  path: string,
  params: Record<string, string>,
  bodyText: string,
  state: OrderMockState,
  headers: Record<string, string> = {},
  lang: MockLang = 'zh',
): MockResponse {
  const handler = ROUTES[`${method} ${path}`];
  if (!handler) return respond(404, { detail: 'Not Found' });
  return localizeResponse(handler({ params, bodyText, state, headers }), lang);
}
