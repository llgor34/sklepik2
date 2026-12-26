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
import { NotFound } from '@features/not-found/not-found';
import { App } from './app';
import { routes } from './app.routes';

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
