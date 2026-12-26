export interface FieldError {
  readonly field: string;
  readonly message: string;
}

/** RFC 9457 body as described in the API contract v1. */
export interface ProblemDetails {
  readonly type?: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance: string;
  readonly code?: string;
  readonly errors?: readonly FieldError[];
}

export function isProblemDetails(body: unknown): body is ProblemDetails {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const candidate = body as Partial<Record<keyof ProblemDetails, unknown>>;
  return typeof candidate.title === 'string' && typeof candidate.status === 'number';
}
