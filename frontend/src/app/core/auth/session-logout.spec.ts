import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fail, nextRequest, settle, typedPassword } from './auth-testing';
import { LOGOUT_PENDING_KEY } from './logout-pending';
import { Session } from './session';
import {
  configureSession,
  fakeRouter,
  fakeStorage,
  installWebLocks,
  loggedIn,
  LOGIN,
  LOGOUT,
  REFRESH,
  removeWebLocks,
} from './session-testing';

const CREDENTIALS = { username: 'anna.nowak', password: typedPassword };
const backend = () => TestBed.inject(HttpTestingController);
const pending = () => localStorage.getItem(LOGOUT_PENDING_KEY);
let router: ReturnType<typeof fakeRouter>;

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage());
  installWebLocks();
  router = configureSession();
});
afterEach(() => {
  removeWebLocks();
  vi.unstubAllGlobals();
});

async function startWithPendingLogout() {
  localStorage.setItem(LOGOUT_PENDING_KEY, 'true');
  const session = TestBed.inject(Session);
  session.restore();
  const request = await nextRequest(LOGOUT);
  backend().expectNone(REFRESH);
  return { session, request };
}

describe('Logout pending mark', () => {
  it('shouldBeWrittenBeforeTheRequest_andRemovedWhenConfirmed', async () => {
    const session = await loggedIn();

    session.signOut();
    expect(pending()).toBe('true');
    (await nextRequest(LOGOUT)).flush(null);
    await settle();

    expect(pending()).toBeNull();
  });

  it('shouldStay_whenLogoutFails', async () => {
    const session = await loggedIn();

    session.signOut();
    (await nextRequest(LOGOUT)).error(new ProgressEvent('error'));
    await settle();

    expect(pending()).toBe('true');
  });
});

describe('Logout pending mark later', () => {
  it('shouldBeRemoved_whenSomebodyLogsIn', async () => {
    localStorage.setItem(LOGOUT_PENDING_KEY, 'true');
    const session = TestBed.inject(Session);

    const done = session.signIn(CREDENTIALS);
    (await nextRequest(LOGIN)).flush(answer('jwt-one'));
    await done;

    expect(pending()).toBeNull();
  });

  it('shouldNotBreakLogout_whenStorageThrows', async () => {
    const refuse = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
    const session = await loggedIn();

    session.signOut();
    (await nextRequest(LOGOUT)).flush(null);
    await settle();

    expect(session.status()).toBe('anonymous');
    expect(session.notice()).toBeNull();
  });
});

describe('Start with a pending logout', () => {
  it('shouldLogOutAndNeverRefresh', async () => {
    const { session, request } = await startWithPendingLogout();

    request.flush(null);
    await session.whenKnown();
    await settle();

    expect(session.status()).toBe('anonymous');
    expect(session.notice()).toBeNull();
    expect(pending()).toBeNull();
    backend().expectNone(REFRESH);
  });

  it('shouldStayAnonymousAndSaySo_whenServerIsStillDown', async () => {
    const { session, request } = await startWithPendingLogout();

    fail(request, 503, 'DOWN');
    await session.whenKnown();

    expect(session.status()).toBe('anonymous');
    expect(session.notice()).toBe('logout-unconfirmed');
    expect(pending()).toBe('true');
    backend().expectNone(REFRESH);
  });
});

describe('Refresh with a pending logout from another tab', () => {
  it('shouldLogOutInsteadOfRefreshing', async () => {
    const session = await loggedIn();
    localStorage.setItem(LOGOUT_PENDING_KEY, 'true');

    const renewed = session.renew(session.credentials());
    const request = await nextRequest(LOGOUT);
    backend().expectNone(REFRESH);
    request.flush(null);

    expect(await renewed).toBeNull();
    expect(session.status()).toBe('anonymous');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('shouldNotKeepTheNewSession_whenMarkedWhileRefreshing', async () => {
    const session = await loggedIn();
    const renewed = session.renew(session.credentials());
    const refresh = await nextRequest(REFRESH);

    localStorage.setItem(LOGOUT_PENDING_KEY, 'true');
    refresh.flush(answer('jwt-two'));
    (await nextRequest(LOGOUT)).flush(null);

    expect(await renewed).toBeNull();
    expect(session.credentials().accessToken).toBeNull();
  });
});
