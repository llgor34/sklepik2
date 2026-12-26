import { HttpErrorResponse } from '@angular/common/http';
import { AppError, ERROR_MESSAGES } from './app-error';
import { isFieldError, isProblemDetails, UncheckedProblemDetails } from './problem-details';

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (!(error instanceof HttpErrorResponse)) {
    return new AppError('unexpected', ERROR_MESSAGES.unexpected);
  }
  if (error.status === 0) {
    return new AppError('network', ERROR_MESSAGES.network, { status: 0 });
  }
  if (isProblemDetails(error.error)) {
    return fromProblem(error, error.error);
  }
  return fromUnknownBody(error.status);
}

function fromProblem(response: HttpErrorResponse, problem: UncheckedProblemDetails): AppError {
  const { status, headers } = response;
  const { detail, code, errors } = problem;
  const message = typeof detail === 'string' && detail ? detail : ERROR_MESSAGES.unexpected;
  return new AppError('api', message, {
    status,
    code: typeof code === 'string' ? code : undefined,
    fieldErrors: Array.isArray(errors) ? errors.filter(isFieldError) : [],
    retryAfterSeconds: toSeconds(headers.get('Retry-After')),
  });
}

function toSeconds(header: string | null): number | undefined {
  return header && /^\d+$/.test(header) ? Number(header) : undefined;
}

function fromUnknownBody(status: number): AppError {
  // A successful status here means that the body could not be parsed.
  if (status >= 200 && status < 300) {
    return new AppError('invalid-response', ERROR_MESSAGES['invalid-response'], { status });
  }
  const kind = status >= 500 ? 'unavailable' : 'unexpected';
  return new AppError(kind, ERROR_MESSAGES[kind], { status });
}
