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

/** A body that passed the guard: only `title` and `status` are checked, the rest is unknown. */
export type UncheckedProblemDetails = Pick<ProblemDetails, 'title' | 'status'> &
  Partial<Readonly<Record<Exclude<keyof ProblemDetails, 'title' | 'status'>, unknown>>>;

export function isProblemDetails(body: unknown): body is UncheckedProblemDetails {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const candidate = body as Partial<Record<keyof ProblemDetails, unknown>>;
  return typeof candidate.title === 'string' && typeof candidate.status === 'number';
}

export function isFieldError(entry: unknown): entry is FieldError {
  if (typeof entry !== 'object' || entry === null) {
    return false;
  }
  const candidate = entry as Partial<Record<keyof FieldError, unknown>>;
  return typeof candidate.field === 'string' && typeof candidate.message === 'string';
}
