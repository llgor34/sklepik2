import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '@core/api/api-base-url';
import { AppError } from '@core/errors/app-error';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Session } from './session';

const COOKIE_ENDPOINTS = ['login', 'refresh', 'logout'];

/** Must stand before `errorInterceptor`, so that it receives failures as `AppError`. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!needsToken(request.url, inject(API_BASE_URL))) {
    return next(request);
  }
  const session = inject(Session);
  const sent = session.credentials();
  return next(withBearer(request, sent.accessToken)).pipe(
    catchError((error: unknown) => {
      if (!sent.accessToken || !isUnauthenticated(error)) {
        return throwError(() => error);
      }
      return from(session.renew(sent)).pipe(
        switchMap((renewed) =>
          renewed ? next(withBearer(request, renewed)) : throwError(() => error),
        ),
      );
    }),
  );
};

/** Only the application's own API gets the token, never another address. */
function needsToken(url: string, apiBaseUrl: string): boolean {
  const path = url.split(/[?#]/)[0];
  return (
    path.startsWith(`${apiBaseUrl}/`) &&
    !COOKIE_ENDPOINTS.some((name) => path === `${apiBaseUrl}/auth/${name}`)
  );
}

function withBearer(request: HttpRequest<unknown>, accessToken: string | null) {
  return accessToken
    ? request.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
    : request;
}

function isUnauthenticated(error: unknown): boolean {
  return error instanceof AppError && error.status === 401 && error.code === 'UNAUTHENTICATED';
}
