import { FieldError } from './problem-details';

export type AppErrorKind = 'network' | 'unavailable' | 'invalid-response' | 'api' | 'unexpected';

export const ERROR_MESSAGES = {
  network: 'Brak połączenia z serwerem. Sprawdź sieć i spróbuj ponownie.',
  unavailable: 'Serwer jest chwilowo niedostępny. Spróbuj ponownie za chwilę.',
  'invalid-response': 'Serwer wysłał nieprawidłową odpowiedź. Spróbuj ponownie.',
  unexpected: 'Coś poszło nie tak. Spróbuj ponownie.',
} as const;

export interface AppErrorDetails {
  readonly status?: number;
  readonly code?: string;
  readonly fieldErrors?: readonly FieldError[];
  readonly retryAfterSeconds?: number;
}

/** The one error type the application handles; `message` is Polish and safe to show. */
export class AppError extends Error {
  override readonly name = 'AppError';
  readonly status: number | null;
  readonly code: string | null;
  readonly fieldErrors: readonly FieldError[];
  /** From the `Retry-After` header; `null` when the server sent none. */
  readonly retryAfterSeconds: number | null;

  constructor(
    readonly kind: AppErrorKind,
    message: string,
    details: AppErrorDetails = {},
  ) {
    super(message);
    this.status = details.status ?? null;
    this.code = details.code ?? null;
    this.fieldErrors = details.fieldErrors ?? [];
    this.retryAfterSeconds = details.retryAfterSeconds ?? null;
  }
}
