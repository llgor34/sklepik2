import { fail } from '@core/auth/auth-testing';
import { installWebLocks, removeWebLocks } from '@core/auth/session-testing';
import {
  CATEGORIES,
  click,
  http,
  listRequest,
  open,
  openWith,
  page,
  pageOf,
  product,
  settled,
  text,
} from './products-testing';

beforeEach(() => installWebLocks());
afterEach(() => {
  page().remove();
  removeWebLocks();
});

const status = () => page().querySelector('app-data-list [role=status]')?.textContent;

describe('the list loading again', () => {
  const threePages = async () => {
    await open();
    http().expectOne(CATEGORIES).flush([]);
    listRequest().flush(pageOf([product()], 45));
    await settled();
  };

  it('shouldSaySo_andKeepTheNumberOfTheShownPage', async () => {
    await threePages();
    expect(status()).not.toContain('Ładowanie');

    await click('Następna');

    expect(status()).toContain('Ładowanie');
    expect(text()).toContain('Strona 1 z 3 (45)');
    expect(page().querySelector('.pages .pi-spinner')).not.toBeNull();
    listRequest().flush(pageOf([product()], 45, 1));
    await settled();
    expect(status()).not.toContain('Ładowanie');
    expect(text()).toContain('Strona 2 z 3 (45)');
    expect(document.activeElement).toBe(page().querySelector('app-data-list'));
  });

  it('shouldDropTheOldError_whenARetryStarts', async () => {
    await open();
    http().expectOne(CATEGORIES).flush([]);
    fail(listRequest(), 500, 'INTERNAL_SERVER_ERROR');
    await settled();

    await click('Spróbuj ponownie');

    expect(text()).not.toContain('Nie udało się pobrać listy.');
    expect(status()).toContain('Ładowanie');
    listRequest().flush(pageOf([product()]));
  });
});

describe('an old answer arriving late', () => {
  it('shouldBeIgnored', async () => {
    await openWith([product()]);
    const header = () => page().querySelectorAll('th button')[1] as HTMLButtonElement;
    header().click();
    await settled();
    const old = listRequest();
    header().click();
    await settled();

    listRequest().flush(pageOf([product({ name: 'Nowy' })]));
    if (!old.cancelled) {
      old.flush(pageOf([product({ name: 'Stary' })]));
    }
    await settled();

    expect(text()).toContain('Nowy');
    expect(text()).not.toContain('Stary');
  });
});
