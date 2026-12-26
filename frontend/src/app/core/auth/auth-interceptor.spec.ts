import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppError } from '@core/errors/app-error';
import { firstValueFrom } from 'rxjs';
import { answer, fail, nextRequest, settle } from './auth-testing';
import {
  configureSession,
  installWebLocks,
  loggedIn,
  refuseAgain,
  REFRESH,
  removeWebLocks,
} from './session-testing';

const URL = '/api/v1/hello';
const get = (url = URL) =>
  firstValueFrom(TestBed.inject(HttpClient).get(url)).catch((error: unknown) => error);
const backend = () => TestBed.inject(HttpTestingController);
const bearer = (request: { request: { headers: { get(name: string): string | null } } }) =>
  request.request.headers.get('Authorization');

beforeEach(async () => {
  installWebLocks();
  configureSession();
  await loggedIn();
});
afterEach(() => removeWebLocks());

describe('authInterceptor token', () => {
  it('shouldAddBearer_whenOwnApiAddress', () => {
    get();

    expect(bearer(backend().expectOne(URL))).toBe('Bearer jwt-one');
  });

  it.each([
    'https://example.org/api/v1/hello',
    '//example.org/api/v1/hello',
    '/api/v1x/hello',
    '/other?next=/api/v1/hello',
    '/api/v1/auth/login',
    '/api/v1/auth/refresh',
    '/api/v1/auth/logout',
  ])('shouldNotAddBearer_whenAddressIs %s', (url) => {
    get(url);

    expect(bearer(backend().expectOne(url))).toBeNull();
  });
});

describe('authInterceptor on 401', () => {
  it('shouldRefreshAndRepeatOnce_whenUnauthenticated', async () => {
    const response = get();
    fail(backend().expectOne(URL), 401, 'UNAUTHENTICATED');
    (await nextRequest(REFRESH)).flush(answer('jwt-two'));

    const repeated = await nextRequest(URL);
    expect(bearer(repeated)).toBe('Bearer jwt-two');
    repeated.flush({ ok: true });

    expect(await response).toEqual({ ok: true });
  });

  it('shouldShareOneRefresh_whenRequestsFailTogether', async () => {
    const responses = [get(), get('/api/v1/other')];
    fail(backend().expectOne(URL), 401, 'UNAUTHENTICATED');
    fail(backend().expectOne('/api/v1/other'), 401, 'UNAUTHENTICATED');
    (await nextRequest(REFRESH)).flush(answer('jwt-two'));
    await settle();

    backend().expectOne(URL).flush(1);
    backend().expectOne('/api/v1/other').flush(2);
    backend().expectNone(REFRESH);
    expect(await Promise.all(responses)).toEqual([1, 2]);
  });

  it('shouldNotRefreshAgain_whenRepeatedRequestIsAlsoRefused', async () => {
    const response = get();
    fail(backend().expectOne(URL), 401, 'UNAUTHENTICATED');
    (await nextRequest(REFRESH)).flush(answer('jwt-two'));
    fail(await nextRequest(URL), 401, 'UNAUTHENTICATED');

    expect(await response).toMatchObject({ code: 'UNAUTHENTICATED' });
    await settle();
    backend().verify();
  });
});

describe('authInterceptor when it does not repeat', () => {
  it('shouldNotRepeat_whenSessionHasExpired', async () => {
    const response = get();
    fail(backend().expectOne(URL), 401, 'UNAUTHENTICATED');
    fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
    await refuseAgain();

    expect(await response).toMatchObject({ code: 'UNAUTHENTICATED' });
    await settle();
    backend().verify();
  });

  it('shouldReportTheConnection_whenRefreshCannotBeAsked', async () => {
    const response = get();
    fail(backend().expectOne(URL), 401, 'UNAUTHENTICATED');
    (await nextRequest(REFRESH)).error(new ProgressEvent('error'));

    expect(await response).toBeInstanceOf(AppError);
    expect(await response).toMatchObject({ kind: 'network' });
  });

  it.each([
    [401, 'INVALID_CREDENTIALS'],
    [403, 'FORBIDDEN'],
  ])('shouldNotRefresh_whenErrorIs %i %s', async (status, code) => {
    const response = get();
    fail(backend().expectOne(URL), status, code);

    expect(await response).toMatchObject({ code });
    backend().expectNone(REFRESH);
  });
});
