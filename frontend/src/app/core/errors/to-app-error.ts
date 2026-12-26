import { HttpErrorResponse } from '@angular/common/http';
import { AppError, ERROR_MESSAGES } from './app-error';
import { isProblemDetails, ProblemDetails } from './problem-details';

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
    return fromProblem(error.status, error.error);
  }
  return fromUnknownBody(error.status);
}

function fromProblem(status: number, problem: ProblemDetails): AppError {
  return new AppError('api', problem.detail || ERROR_MESSAGES.unexpected, {
    status,
    code: problem.code,
    fieldErrors: problem.errors,
  });
}

function fromUnknownBody(status: number): AppError {
  // A successful status here means that the body could not be parsed.
  if (status >= 200 && status < 300) {
    return new AppError('invalid-response', ERROR_MESSAGES['invalid-response'], { status });
  }
  const kind = status >= 500 ? 'unavailable' : 'unexpected';
  return new AppError(kind, ERROR_MESSAGES[kind], { status });
}
