import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from '@core/api/api-base-url';
import { AppError, ERROR_MESSAGES } from '@core/errors/app-error';
import { map, Observable } from 'rxjs';

export interface HelloResponse {
  readonly message: string;
  readonly serverTime: string;
}

// The contract requires an offset; without one the browser's time zone would be used.
const UTC_OFFSET = /(Z|[+-]\d{2}:\d{2})$/;

@Injectable({ providedIn: 'root' })
export class HelloApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/hello`;

  getHello(): Observable<HelloResponse> {
    return this.http.get<unknown>(this.url).pipe(map(toHelloResponse));
  }
}

function toHelloResponse(body: unknown): HelloResponse {
  if (!isHelloResponse(body)) {
    throw new AppError('invalid-response', ERROR_MESSAGES['invalid-response']);
  }
  return body;
}

function isHelloResponse(body: unknown): body is HelloResponse {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const candidate = body as Partial<Record<keyof HelloResponse, unknown>>;
  return (
    typeof candidate.message === 'string' &&
    typeof candidate.serverTime === 'string' &&
    UTC_OFFSET.test(candidate.serverTime) &&
    !Number.isNaN(Date.parse(candidate.serverTime))
  );
}
