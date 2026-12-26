import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from '@core/api/api-base-url';
import { AppError, ERROR_MESSAGES } from '@core/errors/app-error';
import { map, Observable } from 'rxjs';
import { AuthResponse, Credentials, isAuthResponse } from './auth-models';

// A request that never ends would keep the lock shared by all tabs.
export const AUTH_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/auth`;

  login(credentials: Credentials): Observable<AuthResponse> {
    return this.post(`${this.url}/login`, credentials).pipe(map(toAuthResponse));
  }

  refresh(): Observable<AuthResponse> {
    return this.post(`${this.url}/refresh`, null).pipe(map(toAuthResponse));
  }

  logout(): Observable<unknown> {
    return this.post(`${this.url}/logout`, null);
  }

  private post(url: string, body: unknown): Observable<unknown> {
    // `keepalive`: the browser still takes the new cookie when the page is reloaded meanwhile.
    return this.http.post<unknown>(url, body, { timeout: AUTH_TIMEOUT_MS, keepalive: true });
  }
}

function toAuthResponse(body: unknown): AuthResponse {
  if (!isAuthResponse(body)) {
    throw new AppError('invalid-response', ERROR_MESSAGES['invalid-response']);
  }
  return body;
}
