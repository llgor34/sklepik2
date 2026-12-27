import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { answer, nextRequest, settle } from '@core/auth/auth-testing';
import { Session } from '@core/auth/session';
import {
  httpProviders,
  installWebLocks,
  REFRESH,
  removeWebLocks,
} from '@core/auth/session-testing';
import { Home } from '@features/home/home';
import { Login } from '@features/login/login';
import { NotFound } from '@features/not-found/not-found';
import { App } from './app';
import { MENU } from '@core/layout/menu';
import { Route } from '@angular/router';
import { MODULE_ROUTES, routes } from './app.routes';

async function open(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes), ...httpProviders] });
  const session = TestBed.inject(Session);
  session.restore();
  (await nextRequest(REFRESH)).flush(answer('jwt-one'));
  await session.whenKnown();
  const harness = await RouterTestingHarness.create(url);
  const shell = harness.routeDebugElement;
  const outlet = shell?.query((element) => element.componentInstance instanceof Home);
  const missing = shell?.query((element) => element.componentInstance instanceof NotFound);
  return {
    component: (outlet ?? missing)?.componentInstance,
    page: harness.routeNativeElement as HTMLElement,
    title: TestBed.inject(Title).getTitle(),
  };
}

beforeEach(() => installWebLocks());
afterEach(() => removeWebLocks());

describe('routes', () => {
  it('shouldShowStartPage_whenRootAddress', async () => {
    const { component, title } = await open('/');

    expect(component).toBeInstanceOf(Home);
    expect(title).toBe('BreakPoint – Start');
  });

  it.each(['/nie-ma', '/a/b/c'])('shouldShowNotFound_whenAddressIs %s', async (url) => {
    const { component, page, title } = await open(url);

    expect(component).toBeInstanceOf(NotFound);
    expect(page.querySelector('h1')?.textContent).toBe('Nie znaleziono strony');
    expect(title).toBe('BreakPoint – Nie znaleziono strony');
  });

  it('shouldLinkHome_whenNotFound', async () => {
    const { page } = await open('/nie-ma');

    expect(page.querySelector('.page a')?.getAttribute('href')).toBe('/');
  });
});

describe('route setup', () => {
  // A lazy login page that cannot be loaded would leave the last user's page on the screen.
  it('shouldHaveLoginPageInTheFirstBundle', () => {
    expect(routes.find((route) => route.path === 'login')?.component).toBe(Login);
  });

  it('shouldMarkEveryListedPageAsNeedingLogin', () => {
    const shell = routes.find((route) => route.path === '');

    expect(shell?.children?.[0].data).toEqual({ needsLogin: true });
  });
});

describe('App start', () => {
  async function start() {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), ...httpProviders] });
    const fixture = TestBed.createComponent(App);
    const request = await nextRequest(REFRESH);
    await fixture.whenStable();
    return { fixture, request, page: fixture.nativeElement as HTMLElement };
  }

  it('shouldShowOnlyLoading_whileSessionIsRestored', async () => {
    const { page } = await start();

    expect(page.querySelector('[role=status]')?.textContent).toContain('Ładowanie');
    expect(page.querySelector('form')).toBeNull();
  });

  it('shouldOfferRetryWithoutSayingExpired_whenServerIsDown', async () => {
    const { fixture, request, page } = await start();

    request.flush('oops', { status: 500, statusText: 'x' });
    await settle();
    await fixture.whenStable();

    expect(page.querySelector('[role=alert]')?.textContent).toContain('Serwer jest chwilowo');
    expect(page.textContent).not.toContain('Sesja wygasła');
    page.querySelector('button')?.click();
    await nextRequest(REFRESH);
  });
});

/** The pages of the modules that do not say who may open them. */
function undeclared(pages: Route[]): string[] {
  return pages.flatMap((page) => [
    ...(page.data && 'permission' in page.data && page.data['permission'] !== undefined
      ? []
      : [page.path ?? '']),
    ...undeclared(page.children ?? []),
  ]);
}

describe('module pages', () => {
  it('shouldNoticeAPage_whenItDeclaresNoPermission', () => {
    const pages: Route[] = [
      { path: 'bez-danych' },
      { path: 'bez', data: { breadcrumb: 'Bez' } },
      { path: 'dla-wszystkich', data: { breadcrumb: 'x', permission: null } },
      {
        path: 'z',
        data: { breadcrumb: 'x', permission: 'CATALOG_MANAGE' },
        children: [{ path: 'dziecko' }],
      },
    ];

    expect(undeclared(pages)).toEqual(['bez-danych', 'bez', 'dziecko']);
  });

  it('shouldDeclareWhoMayOpenIt_forEveryPageOfAModule', () => {
    expect(undeclared(MODULE_ROUTES)).toEqual([]);
  });

  it('shouldShowEachMenuEntryExactlyToThoseWhoMayOpenItsPage', () => {
    const entries = TestBed.inject(MENU).filter((entry) => entry.path !== '/');

    expect(entries.map((entry) => entry.path)).toContain('/produkty');
    for (const entry of entries) {
      const page = MODULE_ROUTES.find((route) => `/${route.path}` === entry.path);
      expect(page?.data.permission ?? undefined).toBe(entry.permission);
    }
  });

  it('shouldBeProtectedLikeEveryOtherPage', () => {
    const shell = routes.find((route) => route.path === '');
    const pages = shell?.children?.[0];

    expect(pages?.canActivateChild).toHaveLength(1);
    expect(pages?.children).toEqual(expect.arrayContaining(MODULE_ROUTES));
  });
});
