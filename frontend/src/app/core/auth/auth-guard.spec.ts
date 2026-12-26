import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { anonymousOnlyGuard, authGuard } from './auth-guard';
import { answer, fail, nextRequest, settle, userNamed } from './auth-testing';
import { PageData } from './page-data';
import { Session } from './session';
import {
  httpProviders,
  installWebLocks,
  refuseAgain,
  REFRESH,
  removeWebLocks,
} from './session-testing';

@Component({ template: '' })
class Blank {}

const data: PageData = { breadcrumb: 'Raporty', permission: 'REPORT_VIEW' };
const routes: Routes = [
  { path: 'login', component: Blank, canActivate: [anonymousOnlyGuard] },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: '', component: Blank },
      { path: 'raporty', component: Blank, data },
      { path: 'brak-dostepu', component: Blank },
    ],
  },
];

async function open(url: string) {
  TestBed.configureTestingModule({ providers: [...httpProviders, provideRouter(routes)] });
  await RouterTestingHarness.create();
  const router = TestBed.inject(Router);
  const done = router.navigateByUrl(url);
  return { router, done, request: await nextRequest(REFRESH) };
}

const current = () => TestBed.inject(Router).url;

describe('authGuard', () => {
  beforeEach(() => installWebLocks());
  afterEach(() => removeWebLocks());

  it('shouldSendToLoginWithReturnAddress_whenAnonymous', async () => {
    const { done, request } = await open('/raporty');

    fail(request, 401, 'SESSION_EXPIRED');
    await refuseAgain();
    await done;

    expect(current()).toBe('/login?returnUrl=%2Fraporty');
  });

  it('shouldNotDecide_whileSessionIsUnknownOrServerIsDown', async () => {
    const { request } = await open('/raporty');
    expect(current()).toBe('/');

    request.error(new ProgressEvent('error'));
    await settle();

    expect(TestBed.inject(Session).status()).toBe('unavailable');
    expect(TestBed.inject(Router).getCurrentNavigation()).not.toBeNull();
    TestBed.inject(Session).retryRestore();
    (await nextRequest(REFRESH)).flush(answer('jwt-one', userNamed('b', 'ADMIN', ['REPORT_VIEW'])));
    await settle();
    expect(current()).toBe('/raporty');
  });
});

describe('authGuard with a logged-in user', () => {
  beforeEach(() => installWebLocks());
  afterEach(() => removeWebLocks());

  it('shouldOpenPage_whenUserHasThePermission', async () => {
    const { done, request } = await open('/raporty');

    request.flush(answer('jwt-one', userNamed('a', 'MANAGER', ['REPORT_VIEW'])));
    await done;

    expect(current()).toBe('/raporty');
  });

  it('shouldShowForbiddenPage_whenPermissionIsMissing', async () => {
    const { router, done, request } = await open('/raporty');

    request.flush(answer('jwt-one'));
    await done;
    await settle();

    const shown = router.routerState.snapshot.root.firstChild?.firstChild?.routeConfig?.path;
    expect(shown).toBe('brak-dostepu');
  });

  it('shouldSendToStart_whenLoggedInUserOpensLogin', async () => {
    const { done, request } = await open('/login');

    request.flush(answer('jwt-one'));
    await done;

    expect(current()).toBe('/');
  });
});

describe('authGuard on the login page when logged in (REV-007)', () => {
  beforeEach(() => installWebLocks());
  afterEach(() => removeWebLocks());

  it.each([
    ['/login?returnUrl=%2Fraporty', '/raporty'],
    ['/login?returnUrl=%2F%2Fexample.org', '/'],
    ['/login?returnUrl=%2Flogin', '/'],
  ])('shouldGoToTheWantedPage_when %s', async (url, target) => {
    const { done, request } = await open(url);

    request.flush(answer('jwt-one', userNamed('a', 'ADMIN', ['REPORT_VIEW'])));
    await done;

    expect(current()).toBe(target);
  });
});
