import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Permission, User } from '@core/auth/auth-models';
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
import { MENU, MenuItem } from './menu';
import { Shell } from './shell';
import { SIDEBAR_KEY } from './sidebar-preference';

@Component({ template: '<h1>strona</h1>' })
class Blank {}

let loginLoads = true;

const routes: Routes = [
  { path: 'login', component: Blank, canActivate: [() => loginLoads] },
  {
    path: '',
    component: Shell,
    children: [
      {
        path: '',
        pathMatch: 'full',
        component: Blank,
        data: { breadcrumb: 'Start', needsLogin: true },
      },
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

async function render(
  url = '/',
  permissions: Permission[] = [],
  user: Partial<User> = {},
): Promise<void> {
  TestBed.configureTestingModule({ providers: [...httpProviders, provideRouter(routes)] });
  const session = TestBed.inject(Session);
  session.restore();
  (await nextRequest(REFRESH)).flush(
    answer('jwt-one', { ...userNamed('anna.nowak', 'KITCHEN', permissions), ...user }),
  );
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

const entry = (
  path: string,
  label: string,
  group: MenuItem['group'],
  permission?: Permission,
): MenuItem => ({ path, label, group, permission, icon: 'pi pi-file' });

const useMenu = (...items: MenuItem[]) => TestBed.overrideProvider(MENU, { useValue: items });

describe('Shell top bar', () => {
  it('shouldShowNameAndPolishRole_whenLoggedIn', async () => {
    await render();

    expect(texts('header .who span')).toEqual(['Anna Nowak', 'Kuchnia']);
    expect(texts('header .brand')).toEqual(['BreakPoint']);
    expect(find('header .brand').getAttribute('href')).toBe('/');
  });

  it('shouldLogOut_whenTheIconButtonIsPressed', async () => {
    await render();
    const button = find('header .sign-out');
    expect(button.getAttribute('aria-label')).toBe('Wyloguj');
    expect(button.getAttribute('title')).toBe('Wyloguj');

    await click('header .sign-out');

    expect(TestBed.inject(Session).status()).toBe('anonymous');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(page.querySelector('header')).toBeNull();
    (await nextRequest(LOGOUT)).flush(null);
  });

  // jsdom has no layout: that it is cut on screen and leaves room for logout was checked in a browser.
  it('shouldKeepTheWholeNameInThePage_whenItIsVeryLong', async () => {
    const lastName = 'Brzęczyszczykiewicz-'.repeat(5);

    await render('/', [], { lastName });

    expect(find('header .name').textContent).toContain(lastName);
    expect(find('header .sign-out').getAttribute('aria-label')).toBe('Wyloguj');
  });
});

describe('Shell menus', () => {
  it('shouldListOnlyExistingPages_inBothMenus', async () => {
    await render();

    expect(texts('.sidebar nav a')).toEqual(['Start']);
    expect(texts('.tabs a')).toEqual(['Start']);
    expect(page.querySelector('.tabs button')).toBeNull();
    expect(find('.sidebar nav a').getAttribute('aria-current')).toBe('page');
  });

  it('shouldNotShowAGroup_whenItHasNoEntries', async () => {
    await render();

    expect(texts('.sidebar .group')).toEqual(['Sklep']);
  });

  it('shouldPutEntriesUnderTheirGroups_inTheOrderOfTheGroups', async () => {
    useMenu(entry('/raporty', 'Raporty', 'Zarządzanie'), entry('/', 'Start', 'Sklep'));

    await render();

    expect(texts('.sidebar .group')).toEqual(['Sklep', 'Zarządzanie']);
    const [shop, management] = [...page.querySelectorAll('.sidebar ul')];
    expect(shop.textContent?.trim()).toBe('Start');
    expect(management.textContent?.trim()).toBe('Raporty');
    expect(management.getAttribute('aria-labelledby')).toBe('menu-group-1');
  });
});

describe('Shell sidebar button', () => {
  it('shouldHideTheSidebarAndRemember_whenPressed', async () => {
    await render();
    const toggle = find('.toggle');
    expect(toggle.getAttribute('aria-label')).toBe('Menu');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(find(`#${toggle.getAttribute('aria-controls')}`)).toBe(find('.sidebar'));

    await click('.toggle');

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('true');
    // `hidden` takes the links out of the keyboard order.
    expect(find('.sidebar nav a').closest('[hidden]')).toBe(find('.sidebar'));
  });

  it('shouldShowTheSidebarAgain_whenPressedTwice', async () => {
    await render();

    await click('.toggle');
    await click('.toggle');

    expect(find('.sidebar').hidden).toBe(false);
    expect(localStorage.getItem(SIDEBAR_KEY)).toBe('false');
  });

  it('shouldStartHidden_whenRemembered', async () => {
    localStorage.setItem(SIDEBAR_KEY, 'true');

    await render();

    expect(find('.sidebar').hidden).toBe(true);
    expect(find('.toggle').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Breadcrumbs', () => {
  it('shouldShowOnlyStart_onStartPage', async () => {
    await render();

    expect(texts('app-breadcrumbs li')).toEqual(['Start']);
  });

  it('shouldShowTheWay_onADeeperPage', async () => {
    await render('/raporty/dzien');

    expect(texts('app-breadcrumbs li')).toEqual(['Start', 'Raporty', 'Dzień']);
    expect(page.querySelectorAll('app-breadcrumbs .pi-angle-right[aria-hidden]')).toHaveLength(2);
    expect(find('[aria-current=page]').textContent).toBe('Dzień');
  });
});

describe('Shell after logout (REV-003)', () => {
  afterEach(() => (loginLoads = true));

  it('shouldHideThePage_whenTheLoginPageCannotBeOpened', async () => {
    await render();
    loginLoads = false;

    await click('header .sign-out');

    expect(TestBed.inject(Router).url).toBe('/');
    expect(find('h1').closest('[hidden]')).not.toBeNull();
    (await nextRequest(LOGOUT)).flush(null);
  });
});

describe('Shell menu permissions (REV-006)', () => {
  it('shouldHideEntries_whenUserLacksThePermission', async () => {
    useMenu(
      entry('/', 'Start', 'Sklep'),
      entry('/raporty', 'Raporty', 'Zarządzanie', 'REPORT_VIEW'),
      entry('/raporty/dzien', 'Dzień', 'Sklep', 'ORDER_VIEW'),
    );

    await render('/', ['ORDER_VIEW']);

    expect(texts('.sidebar nav a')).toEqual(['Start', 'Dzień']);
    expect(texts('.tabs a')).toEqual(['Start', 'Dzień']);
    expect(texts('.sidebar .group')).toEqual(['Sklep']);
  });
});

const entries = (count: number) =>
  ['Start', 'Dwa', 'Trzy', 'Cztery', 'Pięć', 'Sześć']
    .slice(0, count)
    .map((label, i) => entry(i === 0 ? '/' : i === 4 ? '/raporty/dzien' : `/${i}`, label, 'Sklep'));
const moreButton = () => page.querySelector<HTMLButtonElement>('.tabs button');

describe('Shell bottom menu with many entries', () => {
  it('shouldShowFourEntries_whenThereAreFour', async () => {
    useMenu(...entries(4));

    await render();

    expect(texts('.tabs a')).toEqual(['Start', 'Dwa', 'Trzy', 'Cztery']);
    expect(moreButton()).toBeNull();
  });

  it('shouldPutTheFifthAndLaterUnderWiecej', async () => {
    useMenu(...entries(6));

    await render();

    expect(texts('.tabs a')).toEqual(['Start', 'Dwa', 'Trzy', 'Cztery']);
    expect(moreButton()?.textContent?.trim()).toBe('Więcej');
    expect(moreButton()?.getAttribute('aria-expanded')).toBe('false');
    expect(texts('.sidebar nav a')).toHaveLength(6);
    await click('.tabs button');
    expect(moreButton()?.getAttribute('aria-expanded')).toBe('true');
    expect(texts('.more a')).toEqual(['Pięć', 'Sześć']);
  });

  it('shouldMarkWiecejAndCloseIt_whenOneOfItsPagesIsOpened', async () => {
    useMenu(...entries(5));
    await render();
    await click('.tabs button');

    await click('.more a');

    expect(TestBed.inject(Router).url).toBe('/raporty/dzien');
    expect(moreButton()?.classList).toContain('selected');
    expect(moreButton()?.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Shell places for the whole application', () => {
  it('shouldHoldAnEmptyOrderPanelAndTheMessages', async () => {
    await render();

    expect(find('app-order-panel').childNodes).toHaveLength(0);
    expect(page.querySelector('app-message-host')).not.toBeNull();
  });
});
