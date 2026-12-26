import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppError, ERROR_MESSAGES } from '@core/errors/app-error';
import { answer, fail, nextRequest, settle, typedPassword } from './auth-testing';
import { Session } from './session';
import {
  configureSession,
  refuseAgain,
  fakeStorage,
  loggedIn,
  LOGIN,
  LOGOUT,
  REFRESH,
  fakeRouter,
  installWebLocks,
  removeWebLocks,
} from './session-testing';

const CREDENTIALS = { username: 'anna.nowak', password: typedPassword };
const none = (url: string) => TestBed.inject(HttpTestingController).expectNone(url);
let router: ReturnType<typeof fakeRouter>;

beforeEach(() => {
  installWebLocks();
  router = configureSession(fakeRouter('/raporty'));
});
afterEach(() => removeWebLocks());

async function restore() {
  const session = TestBed.inject(Session);
  session.restore();
  return { session, request: await nextRequest(REFRESH) };
}

describe('Session restore', () => {
  it('shouldBeLoggedIn_whenRefreshCookieIsAccepted', async () => {
    const { session, request } = await restore();
    expect(session.status()).toBe('unknown');

    request.flush(answer('jwt-one'));
    await session.whenKnown();

    expect(session.status()).toBe('authenticated');
    expect(session.user()?.username).toBe('anna.nowak');
  });

  it('shouldBeAnonymousWithoutNotice_whenThereIsNoSession', async () => {
    const { session, request } = await restore();

    fail(request, 401, 'SESSION_EXPIRED');
    await refuseAgain();
    await session.whenKnown();

    expect(session.status()).toBe('anonymous');
    expect(session.notice()).toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('Session restore when the server cannot be asked', () => {
  it.each([500, 503, 429])('shouldBeUnavailable_whenServerAnswers %i', async (status) => {
    const { session, request } = await restore();

    request.flush('oops', { status, statusText: 'x' });
    await settle();

    expect(session.status()).toBe('unavailable');
    expect(session.notice()).toBeNull();
  });

  it('shouldRecover_whenRetriedAfterNetworkError', async () => {
    const { session, request } = await restore();
    request.error(new ProgressEvent('error'));
    await settle();
    expect(session.problem()).toBe(ERROR_MESSAGES.network);

    session.retryRestore();
    (await nextRequest(REFRESH)).flush(answer('jwt-one'));
    await session.whenKnown();

    expect(session.status()).toBe('authenticated');
  });

  it('shouldBeUnavailable_whenAnswerIsNotASession', async () => {
    const { session, request } = await restore();

    request.flush({ accessToken: 'jwt-one' });
    await settle();

    expect(session.status()).toBe('unavailable');
  });
});

describe('Session restore started twice', () => {
  it('shouldAskOnlyOnce_whenRestoredTwice', async () => {
    const session = TestBed.inject(Session);

    session.restore();
    session.restore();

    expect((await nextRequest(REFRESH)).request.body).toBeNull();
  });
});

describe('Session sign in', () => {
  it('shouldHoldTheUser_whenLoginSucceeds', async () => {
    const session = TestBed.inject(Session);

    const done = session.signIn(CREDENTIALS);
    const request = await nextRequest(LOGIN);
    request.flush(answer('jwt-one'));
    await done;

    expect(request.request.body).toEqual(CREDENTIALS);
    expect(session.credentials().accessToken).toBe('jwt-one');
  });

  it('shouldFailWithAppError_whenLoginIsRefused', async () => {
    const session = TestBed.inject(Session);

    const done = session.signIn(CREDENTIALS).catch((error: unknown) => error);
    fail(await nextRequest(LOGIN), 401, 'INVALID_CREDENTIALS');

    expect(await done).toBeInstanceOf(AppError);
    expect(session.user()).toBeNull();
    none(REFRESH);
  });
});

describe('Session token', () => {
  it('shouldKeepNothingInStorage_whenLoggedIn', async () => {
    const [local, perTab] = [fakeStorage(), fakeStorage()];
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', perTab);

    await loggedIn();

    expect(local.setItem).not.toHaveBeenCalled();
    expect(perTab.setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('Session sign out', () => {
  it('shouldLogOutAtOnce_whenSignedOut', async () => {
    const session = await loggedIn();

    session.signOut();

    expect(session.status()).toBe('anonymous');
    expect(session.credentials().accessToken).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    (await nextRequest(LOGOUT)).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('shouldStayLoggedOutAndSaySo_whenLogoutRequestFails', async () => {
    const session = await loggedIn();

    session.signOut();
    (await nextRequest(LOGOUT)).error(new ProgressEvent('error'));
    await settle();

    expect(session.status()).toBe('anonymous');
    expect(session.notice()).toBe('logout-unconfirmed');
  });

  it('shouldStayLoggedOut_whenRefreshFinishesAfterLogout', async () => {
    const session = await loggedIn();
    const renewed = session.renew(session.credentials());
    const refresh = await nextRequest(REFRESH);

    session.signOut();
    none(LOGOUT);
    refresh.flush(answer('jwt-two'));

    expect(await renewed).toBeNull();
    expect(session.status()).toBe('anonymous');
    expect(session.credentials().accessToken).toBeNull();
    (await nextRequest(LOGOUT)).flush(null);
  });
});

describe('Session renew', () => {
  it('shouldShareOneRefresh_whenAskedTwiceAtOnce', async () => {
    const session = await loggedIn();
    const sent = session.credentials();

    const both = Promise.all([session.renew(sent), session.renew(sent)]);
    (await nextRequest(REFRESH)).flush(answer('jwt-two'));

    expect(await both).toEqual(['jwt-two', 'jwt-two']);
    none(REFRESH);
  });

  it('shouldUseNewerToken_whenItWasAlreadyRefreshed', async () => {
    const session = await loggedIn();
    const sent = session.credentials();
    const first = session.renew(sent);
    (await nextRequest(REFRESH)).flush(answer('jwt-two'));
    await first;

    expect(await session.renew(sent)).toBe('jwt-two');
    none(REFRESH);
  });
});

describe('Session renew that fails', () => {
  it('shouldEndAndRememberThePage_whenSessionHasExpired', async () => {
    const session = await loggedIn();

    const renewed = session.renew(session.credentials());
    fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
    await refuseAgain();

    expect(await renewed).toBeNull();
    expect(session.notice()).toBe('expired');
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/raporty' },
    });
  });

  it.each([0, 500])('shouldStayLoggedIn_whenRefreshFailsWith %i', async (status) => {
    const session = await loggedIn();

    const renewed = session.renew(session.credentials()).catch((error: unknown) => error);
    const request = await nextRequest(REFRESH);
    if (status) {
      request.flush('oops', { status, statusText: 'x' });
    } else {
      request.error(new ProgressEvent('error'));
    }

    expect(await renewed).toBeInstanceOf(AppError);
    expect(session.status()).toBe('authenticated');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('Session without Web Locks', () => {
  beforeEach(() => removeWebLocks());

  async function firstRefusal() {
    const session = TestBed.inject(Session);
    session.restore();
    fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
    await settle(550);
    return { session, second: TestBed.inject(HttpTestingController).expectOne(REFRESH) };
  }

  it('shouldTryOnceMore_whenAnotherTabMayHaveUsedTheCookie', async () => {
    const { session, second } = await firstRefusal();

    second.flush(answer('jwt-two'));
    await session.whenKnown();

    expect(session.status()).toBe('authenticated');
  });

  it('shouldGiveUp_whenRefusedTwice', async () => {
    const { session, second } = await firstRefusal();

    fail(second, 401, 'SESSION_EXPIRED');
    await session.whenKnown();

    expect(session.status()).toBe('anonymous');
    await settle(550);
    none(REFRESH);
  });
});

describe('Session and a reload during a refresh (REV-002)', () => {
  it('shouldTryOnceMore_whenRefusedEvenWithWebLocks', async () => {
    const session = TestBed.inject(Session);
    session.restore();
    fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
    await settle(550);

    TestBed.inject(HttpTestingController).expectOne(REFRESH).flush(answer('jwt-two'));
    await session.whenKnown();

    expect(session.status()).toBe('authenticated');
  });

  it('shouldLetRequestsOutliveThePage_whenAskingTheCookieEndpoints', async () => {
    const session = TestBed.inject(Session);
    const signedIn = session.signIn(CREDENTIALS);
    const login = await nextRequest(LOGIN);
    login.flush(answer('jwt-one'));
    await signedIn;
    const renewed = session.renew(session.credentials());
    const refresh = await nextRequest(REFRESH);
    refresh.flush(answer('jwt-two'));
    await renewed;
    session.signOut();
    const logout = await nextRequest(LOGOUT);

    expect([login, refresh, logout].map(({ request }) => request.keepalive)).toEqual([
      true,
      true,
      true,
    ]);
  });
});

describe('Session retry delay', () => {
  const openedAs = (type: string) =>
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as never]);
  afterEach(() => vi.restoreAllMocks());

  async function refusedOnce() {
    TestBed.inject(Session).restore();
    fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
    await settle(200);
  }

  // Nobody without a session should wait noticeably for the login page.
  it('shouldRetrySoon_whenThePageWasOpened', async () => {
    openedAs('navigate');

    await refusedOnce();

    fail(TestBed.inject(HttpTestingController).expectOne(REFRESH), 401, 'SESSION_EXPIRED');
  });

  it.each(['reload', 'back_forward'])('shouldWaitLonger_whenThePageCameBy %s', async (type) => {
    openedAs(type);

    await refusedOnce();

    none(REFRESH);
    await refuseAgain();
  });
});
