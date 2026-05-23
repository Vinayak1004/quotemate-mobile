import type { AxiosError } from 'axios';

interface ProblemDetails {
  detail?: string;
  errors?: {
    fieldErrors?: Record<string, string[]>;
    formErrors?: string[];
    message?: string;
  };
}

export function extractApiError(e: unknown, fallback: string): string {
  const ax = e as AxiosError<ProblemDetails>;
  const data = ax?.response?.data;
  if (!data) return ax?.message ?? fallback;
  if (data.detail) return data.detail;
  const fe = data.errors?.fieldErrors;
  if (fe) {
    const lines = Object.entries(fe).map(([k, v]) => `${k}: ${v.join(', ')}`);
    if (lines.length) return lines.join('\n');
  }
  const formErrors = data.errors?.formErrors;
  if (formErrors && formErrors.length) return formErrors.join('\n');
  if (data.errors?.message) return data.errors.message;
  return fallback;
}
