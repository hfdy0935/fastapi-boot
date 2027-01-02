export type MockResponse = {
  status: number;
  statusText: string;
  body: string;
};

// MCP tools/call 的结果：与 HTTP 响应分开（协议层是 CallToolResult，不是 HTTP 状态码）
export type McpToolResult = {
  isError: boolean;
  // content 为 text 项时的文本（通常是 JSON 字符串）
  text: string;
  // 协议层结果，用于在调试面板里原样展示
  raw: Record<string, unknown>;
};


export type MockBook = { name: string; author: string; price: number; id: number };
export type MockUser = { id: number; name: string; age: number };

export type MockState = {
  books: MockBook[];
  nextBookId: number;
  users: MockUser[];
  nextUserId: number;
  // common_dependency 示例的 items：id -> 名称，支持 PUT 改名、DELETE 删除
  items: Record<string, Record<number, string>>;
};

export type MockLang = 'zh' | 'en';

export type MockContext = {
  params: Record<string, string>;
  bodyText: string;
  state: MockState;
  lang: MockLang;
};

export type MockHandler = (ctx: MockContext) => MockResponse;

export type McpToolContext = {
  // MCP 工具入参：已按 inputSchema 解析的类型（integer 为 number 等）
  args: Record<string, unknown>;
  state: MockState;
};

export type McpToolHandler = (ctx: McpToolContext) => McpToolResult;

export type ValidationIssue = {
  type: string;
  loc: (string | number)[];
  msg: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
};

export type BookDTO = { name: string; author: string; price: number };
export type UserDTO = { id: number; name: string; age: number };
