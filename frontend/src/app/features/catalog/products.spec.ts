import { By } from '@angular/platform-browser';
import { fail, settle } from '@core/auth/auth-testing';
import { installWebLocks, removeWebLocks } from '@core/auth/session-testing';
import { SEARCH_DELAY_MS } from '@shared/list/list-filters';
import { Select } from 'primeng/select';
import {
  CATEGORIES,
  click,
  harness,
  http,
  listRequest,
  open,
  openWith,
  page,
  pageOf,
  PRODUCTS,
  product,
  SAUCES,
  settled,
  shown,
  text,
  type,
  url,
} from './products-testing';

beforeEach(() => installWebLocks());
afterEach(() => {
  page().remove();
  removeWebLocks();
  vi.unstubAllGlobals();
});

const rows = () => [...page().querySelectorAll('tbody tr')];
const cell = (row: number, column: number) =>
  rows()[row].querySelectorAll('td')[column].textContent?.replace(/\s+/g, ' ').trim();

describe('product list states', () => {
  it('shouldShowLoadingAndThenTheProducts', async () => {
    await open();
    expect(page().querySelector('[role=status]')?.textContent).toContain('Ładowanie');

    http().expectOne(CATEGORIES).flush([SAUCES]);
    const request = listRequest();
    expect(request.query).toBe('page=0&sort=name,asc');
    request.flush(
      pageOf([
        product(),
        product({ id: 2, name: 'Ketchup', unit: 'G', price: null, stock: -1.5, active: false }),
      ]),
    );
    await settled();

    expect(rows()).toHaveLength(2);
    expect([0, 1, 2, 3, 4, 5, 6].map((column) => cell(0, column))).toEqual([
      'Ser',
      '590-1',
      'Sosy',
      '12,50 zł',
      '7,00 zł',
      '12 szt.',
      'Aktywny',
    ]);
    expect(cell(1, 3)).toBe('tylko składnik');
    expect(cell(1, 4)).toBe('7,00 zł za 100 g');
    expect(cell(1, 5)).toBe('-1,5 g');
    expect(cell(1, 6)).toBe('Nieaktywny');
    expect(rows()[1].querySelector('.mark .pi-ban')).not.toBeNull();
  });

  it('shouldSayThatThereAreNone_whenTheCatalogIsEmpty', async () => {
    await openWith([]);

    expect(text()).toContain('Nie ma jeszcze produktów.');
    expect(text()).not.toContain('Wyczyść filtry');
  });
});

describe('product list without rows', () => {
  it('shouldOfferToClearTheFilters_whenNothingMatches', async () => {
    await openWith([], '/produkty?search=xyz');

    expect(text()).toContain('Nic nie pasuje do wyszukiwania i filtrów.');
    await click('Wyczyść filtry');

    expect(url()).toBe('/produkty');
    expect(listRequest().query).toBe('page=0&sort=name,asc');
  });

  it('shouldShowTheErrorWithRetry_whenTheListCannotBeLoaded', async () => {
    await open();
    http().expectOne(CATEGORIES).flush([]);
    fail(listRequest(), 500, 'INTERNAL_SERVER_ERROR');
    await settled();

    expect(page().querySelector('[role=alert]')?.textContent).toContain(
      'Nie udało się pobrać listy. INTERNAL_SERVER_ERROR.',
    );
    await click('Spróbuj ponownie');
    listRequest().flush(pageOf([product()]));
    await settled();

    expect(rows()).toHaveLength(1);
    expect(page().querySelector('[role=alert]')?.textContent?.trim()).toBe('');
  });
});

describe('product list and the address', () => {
  it('shouldAskForWhatTheAddressSays', async () => {
    await open('/produkty?page=2&sort=stock,desc&search=se&categoryId=3&unit=G&active=false');
    http().expectOne(CATEGORIES).flush([SAUCES]);

    expect(listRequest().query).toBe(
      'search=se&categoryId=3&unit=G&active=false&page=1&sort=stock,desc',
    );
  });

  it('shouldSortByTheColumn_andTurnTheOrderWhenChosenAgain', async () => {
    await openWith([product()]);
    const header = () => page().querySelectorAll('th')[1];
    expect(page().querySelector('th')?.getAttribute('aria-sort')).toBe('ascending');

    header().querySelector('button')?.click();
    await settled();
    expect(url()).toBe('/produkty?sort=code,asc');
    listRequest().flush(pageOf([product()]));
    await settled();
    header().querySelector('button')?.click();
    await settled();

    expect(listRequest().query).toBe('page=0&sort=code,desc');
    expect(header().getAttribute('aria-sort')).toBe('descending');
  });
});

describe('product list pages and search', () => {
  it('shouldChangeThePage_andStartAtTheFirstAfterAFilter', async () => {
    await open();
    http().expectOne(CATEGORIES).flush([SAUCES]);
    listRequest().flush(pageOf([product()], 45));
    await settled();
    expect(text()).toContain('Strona 1 z 3 (45)');

    await click('Następna');
    expect(url()).toBe('/produkty?page=2');
    listRequest().flush(pageOf([product()], 45, 1));
    await settled();
    const status = harness.fixture.debugElement.queryAll(By.directive(Select))[2];
    status.triggerEventHandler('ngModelChange', 'true');
    await settled();

    expect(url()).toBe('/produkty?active=true');
    expect(listRequest().query).toBe('active=true&page=0&sort=name,asc');
  });
});

describe('product list search and last page', () => {
  it('shouldSearchOnceAfterTyping', async () => {
    await openWith([product()]);

    await type('filter-search', 'k');
    await type('filter-search', 'ke');
    http().expectNone((r) => r.url === PRODUCTS);
    await settle(SEARCH_DELAY_MS + 50);

    expect(url()).toBe('/produkty?search=ke');
    expect(listRequest().query).toBe('search=ke&page=0&sort=name,asc');
  });

  it('shouldGoToTheLastPage_whenTheAskedOneIsPastTheEnd', async () => {
    await open('/produkty?page=9');
    http().expectOne(CATEGORIES).flush([]);
    listRequest().flush(pageOf([], 25, 8));
    await settled();

    expect(url()).toBe('/produkty?page=2');
    expect(listRequest().query).toBe('page=1&sort=name,asc');
  });
});

describe('product list on small screens', () => {
  it('shouldShowCardsAndTheFiltersInASheet', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await openWith([product()]);

    expect(page().querySelector('table')).toBeNull();
    expect(page().querySelector('.cards li')?.textContent?.replace(/\s+/g, ' ')).toContain(
      '12,50 zł',
    );
    expect(page().querySelectorAll('p-select')).toHaveLength(0);
    await click('Filtry');

    // Category, unit, status and the sorting.
    expect(document.querySelectorAll('.bottom-sheet p-select')).toHaveLength(4);
  });
});

describe('deactivating', () => {
  const answer = (active: boolean) => {
    const request = http().expectOne(`${PRODUCTS}/1/active`);
    expect(request.request.body).toEqual({ active });
    request.flush(product({ active }));
  };

  it('shouldDeactivateAtOnceAndActivateAgain_whenCofnij', async () => {
    await openWith([product()]);

    await click('Dezaktywuj Ser');
    answer(false);
    listRequest().flush(pageOf([product({ active: false })]));
    await settled();

    expect(page().querySelector('p-dialog')).toBeNull();
    expect(shown[0].summary).toBe('Dezaktywowano „Ser”.');
    expect(text()).toContain('Nieaktywny');
    shown[0].data.undo();
    answer(true);
    listRequest().flush(pageOf([product()]));
    await settled();

    expect(text()).not.toContain('Nieaktywny');
  });
});

describe('a failed deactivation', () => {
  it('shouldSayWhy_whenItFails', async () => {
    await openWith([product()]);

    await click('Dezaktywuj Ser');
    fail(http().expectOne(`${PRODUCTS}/1/active`), 500, 'INTERNAL_SERVER_ERROR');
    await settled();

    expect(shown).toEqual([
      expect.objectContaining({ severity: 'error', summary: 'INTERNAL_SERVER_ERROR.' }),
    ]);
    // What the list shows may be wrong by now.
    listRequest().flush(pageOf([product({ active: false })]));
    await settled();
    expect(text()).toContain('Nieaktywny');
  });
});
