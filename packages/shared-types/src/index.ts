// API response envelope shared across clients.
export interface ApiEnvelope<T> {
  data: T;
  meta?: { nextCursor?: string | null; total?: number };
}

export interface ApiError {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  errors?: unknown;
  traceId?: string;
}
