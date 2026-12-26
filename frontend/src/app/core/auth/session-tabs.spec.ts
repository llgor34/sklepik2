import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthMessage, CHANNEL_NAME } from './auth-channel';
import { answer, nextRequest, settle, userNamed } from './auth-testing';
import { Session } from './session';
import {
  configureSession,
  fakeRouter,
  installWebLocks,
  loggedIn,
  LOGOUT,
  REFRESH,
  removeWebLocks,
} from './session-testing';

let router: ReturnType<typeof fakeRouter>;
let otherTab: BroadcastChannel;
let heard: AuthMessage[];

beforeEach(() => {
  installWebLocks();
  router = configureSession();
  heard = [];
  otherTab = new BroadcastChannel(CHANNEL_NAME);
  otherTab.onmessage = ({ data }) => heard.push(data);
});
afterEach(() => {
  otherTab.close();
  removeWebLocks();
});

async function fromOtherTab(message: AuthMessage): Promise<void> {
  otherTab.postMessage(message);
  await settle(20);
}

describe('Session across tabs', () => {
  it('shouldTellOtherTabs_whenRefreshedAndWhenSignedOut', async () => {
    const session = await loggedIn();
    session.signOut();
    (await nextRequest(LOGOUT)).flush(null);
    await settle(20);

    expect(heard.map((message) => message.type)).toEqual(['session', 'logout']);
  });

  it('shouldLogOut_whenAnotherTabLogsOut', async () => {
    const session = await loggedIn();

    await fromOtherTab({ type: 'logout' });

    expect(session.status()).toBe('anonymous');
    expect(session.credentials().accessToken).toBeNull();
    expect(session.notice()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('shouldUseTheNewSession_whenAnotherTabRefreshed', async () => {
    const session = await loggedIn();
    const sent = session.credentials();

    await fromOtherTab({ type: 'session', session: answer('jwt-other-tab') });

    expect(await session.renew(sent)).toBe('jwt-other-tab');
    TestBed.inject(HttpTestingController).expectNone(REFRESH);
  });
});

describe('Session and another account', () => {
  it('shouldFollowTheOtherAccount_whenAnotherUserLoggedInThere', async () => {
    const session = await loggedIn();
    const sent = session.credentials();

    await fromOtherTab({ type: 'session', session: answer('jwt-b', userNamed('jan.kowal')) });

    expect(session.user()?.username).toBe('jan.kowal');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    expect(await session.renew(sent)).toBeNull();
  });

  it('shouldStayLoggedOut_whenAnotherTabSendsASession', async () => {
    const session = TestBed.inject(Session);
    await loggedIn();
    session.signOut();

    await fromOtherTab({ type: 'session', session: answer('jwt-b') });

    expect(session.status()).toBe('anonymous');
    TestBed.inject(HttpTestingController).expectOne(LOGOUT).flush(null);
  });

  it('shouldIgnoreMessage_whenItIsNotASession', async () => {
    const session = await loggedIn();

    otherTab.postMessage({ type: 'session', session: { accessToken: 7 } });
    await settle(20);

    expect(session.credentials().accessToken).toBe('jwt-one');
  });
});
