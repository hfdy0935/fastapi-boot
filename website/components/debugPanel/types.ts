export type Lang = 'zh' | 'en';
export type AppKey = string;

export type Param = {
  name: string;
  in: 'path' | 'query' | 'header';
  required?: boolean;
  schema?: Record<string, unknown>;
  example?: unknown;
  examples?: Record<string, { value?: unknown }>;
};

export type RequestBody = {
  content?: Record<string, { schema?: Record<string, unknown> }>;
};

export type Operation = {
  method: string;
  path: string;
  summary: string;
  description: string;
  purpose: string;
  tags: string[];
  parameters: Param[];
  requestBody?: RequestBody;
};

export type Spec = {
  paths?: Record<string, Record<string, Record<string, unknown>>>;
  components?: { schemas?: Record<string, Record<string, unknown>> };
};

export type FormState = {
  params: Record<string, string>;
  body: string;
  loading: boolean;
  status: number | null;
  statusText: string;
  response: string;
  error: string | null;
};
