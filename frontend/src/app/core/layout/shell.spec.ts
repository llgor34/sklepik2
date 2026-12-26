import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { answer, nextRequest, settle, userNamed } from '@core/auth/auth-testing';
import { Session } from '@core/auth/session';
import {
  fakeStorage,
  httpProviders,
  installWebLocks,
  LOGOUT,
  REFRESH,
  removeWebLocks,
} from '@core/auth/session-testing';
import { Shell } from './shell';
import { SIDEBAR_KEY } from './sidebar-preference';

@Component({ template: '<h1>strona</h1>' })
class Blank {}

const routes: Routes = [
  { path: 'login', component: Blank },
  {
    path: '',
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', component: Blank, data: { breadcrumb: 'Start' } },
      {
        path: 'raporty',
        data: { breadcrumb: 'Raporty' },
        children: [{ path: 'dzien', component: Blank, data: { breadcrumb: 'Dzień' } }],
      },
    ],
  },
];

let harness: RouterTestingHarness;
let page: HTMLElement;

async function render(url = '/'): Promise<void> {
  TestBed.configureTestingModule({ providers: [...httpProviders, provideRouter(routes)] });
  const session = TestBed.inject(Session);
  session.restore();
  (await nextRequest(REFRESH)).flush(answer('jwt-one', userNamed('anna.nowak', 'KITCHEN', [])));
  await session.whenKnown();
  harness = await RouterTestingHarness.create(url);
  page = harness.fixture.nativeElement;
  document.body.appendChild(page);
  await settled();
}

async function settled(): Promise<void> {
  await settle();
  await harness.fixture.whenStable();
}

const find = <T extends HTMLElement>(selector: string) => page.querySelector(selector) as T;
const texts = (selector: string) =>
  [...page.querySelectorAll(selector)].map((element) =>
    element.textContent?.replace(/\s+/g, ' ').trim(),
  );

async function click(selector: string): Promise<void> {
  find(selector).click();
  await settled();
}

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage());
  installWebLocks();
});
afterEach(() => {
  page.remove();
  removeWebLocks();
  vi.unstubAllGlobals();
});

describe('Shell menus', () => {
  it('shouldShowNameAndPolishRole_whenLoggedIn', async () => {
    await render();

    expect(texts('.sidebar .who span')).toEqual(['Anna Nowak', 'Kuchnia']);
  });

  it('shouldListOnlyExistingPages_inBothMenus', async () => {
    await render();

    expect(texts('.sidebar nav a')).toEqual(['Start']);
    expect(texts('.tabs .tab')).toEqual(['Start', 'Więcej']);
    expect(find('.sidebar nav a').getAttribute('aria-current')).toBe('page');
  });

  it('shouldKeepNamesAndRemember_whenCollapsed', async () => {
    await render();

    await click('.toggle');

    expect(find('.sidebar').classList).toContain('collapsed');
    expect(find('.toggle').getAttribute('aria-label')).toBe('Rozwiń menu');
    expect(texts('.sidebar nav a')).toEqual(['Start']);
    expect(find('.sidebar nav a').getAttribute('title')).toBe('Start');
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('true');
  });

  it('shouldStartCollapsed_whenRemembered', async () => {
    localStorage.setItem(SIDEBAR_KEY, 'true');

    await render();

    expect(find('.sidebar').classList).toContain('collapsed');
  });
});

describe('Shell phone menu', () => {
  it('shouldOfferLogoutUnderMore_onPhones', async () => {
    await render();
    expect(page.querySelector('.more')).toBeNull();

    await click('.tabs button');
    expect(find('.tabs button').getAttribute('aria-expanded')).toBe('true');
    await click('.more button');

    expect(TestBed.inject(Session).status()).toBe('anonymous');
    expect(TestBed.inject(Router).url).toBe('/login');
    (await nextRequest(LOGOUT)).flush(null);
  });

  it('shouldCloseMoreAndReturnFocus_whenEscapePressed', async () => {
    await render();
    await click('.tabs button');
    const spy = vi.spyOn(find('.tabs button'), 'focus');

    find('.more button').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settled();

    // jsdom ignores media queries, so the phone menu cannot really take the focus here.
    expect(page.querySelector('.more')).toBeNull();
    expect(spy).toHaveBeenCalled();
  });
});

describe('Breadcrumbs', () => {
  it('shouldShowOnlyStart_onStartPage', async () => {
    await render();

    expect(texts('app-breadcrumbs li')).toEqual(['Start']);
  });

  it('shouldShowTheWay_onADeeperPage', async () => {
    await render('/raporty/dzien');

    expect(texts('app-breadcrumbs li')).toEqual(['Start/', 'Raporty/', 'Dzień']);
    expect(find('[aria-current=page]').textContent).toBe('Dzień');
  });
});
