import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { errorInterceptor } from '@core/errors/error-interceptor';
import { authInterceptor } from './auth-interceptor';
import { answer, fail, nextRequest, settle } from './auth-testing';
import { AFTER_RELOAD_MS } from './reuse-retry-delay';
import { Session } from './session';

export const LOGIN = '/api/v1/auth/login';
export const REFRESH = '/api/v1/auth/refresh';
export const LOGOUT = '/api/v1/auth/logout';

export const httpProviders = [
  provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
  provideHttpClientTesting(),
];

/** Stands for the Web Locks API of a browser: one holder at a time. */
export function installWebLocks(): void {
  let tail: Promise<unknown> = Promise.resolve();
  const request = (_name: string, task: () => Promise<unknown>) => {
    const result = tail.then(task);
    tail = result.catch(() => undefined);
    return result;
  };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
}

export function removeWebLocks(): void {
  Reflect.deleteProperty(navigator, 'locks');
}

/** Node's own `localStorage` hides the one of jsdom, so tests that look at storage bring one. */
export function fakeStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => void entries.set(key, value)),
    removeItem: (key: string) => void entries.delete(key),
  };
}

export async function loggedIn(jwt = 'jwt-one'): Promise<Session> {
  const session = TestBed.inject(Session);
  session.restore();
  (await nextRequest(REFRESH)).flush(answer(jwt));
  await session.whenKnown();
  return session;
}

/** A refused refresh is asked once more after a moment; refuses that attempt too. */
export async function refuseAgain(): Promise<void> {
  await settle(AFTER_RELOAD_MS + 50);
  fail(TestBed.inject(HttpTestingController).expectOne(REFRESH), 401, 'SESSION_EXPIRED');
}

/** A router that only records where the session sends the user. */
export function fakeRouter(url = '/') {
  return {
    url,
    getCurrentNavigation: () => null,
    navigate: vi.fn().mockResolvedValue(true),
    navigateByUrl: vi.fn().mockResolvedValue(true),
  };
}

export function configureSession(router = fakeRouter()) {
  TestBed.configureTestingModule({
    providers: [...httpProviders, { provide: Router, useValue: router }],
  });
  return router;
}
