import { baseResp } from '../http';
import type { MockHandler } from '../types';

export const app2Handlers: Record<string, MockHandler> = {
  'app2 get /hello': () => baseResp('world from subapp2'),
};
