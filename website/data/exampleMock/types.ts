export type MockResponse = {
  status: number;
  statusText: string;
  body: string;
};

export type MockBook = { name: string; author: string; price: number; id: number };
export type MockUser = { id: number; name: string; age: number };

export type MockState = {
  books: MockBook[];
  nextBookId: number;
  users: MockUser[];
  nextUserId: number;
};

export type MockLang = 'zh' | 'en';

export type MockContext = {
  params: Record<string, string>;
  bodyText: string;
  state: MockState;
  lang: MockLang;
};

export type MockHandler = (ctx: MockContext) => MockResponse;

export type ValidationIssue = {
  type: string;
  loc: (string | number)[];
  msg: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
};

export type BookDTO = { name: string; author: string; price: number };
export type UserDTO = { id: number; name: string; age: number };
