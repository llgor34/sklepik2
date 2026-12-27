import { fail } from '@core/auth/auth-testing';
import { installWebLocks, removeWebLocks } from '@core/auth/session-testing';
import {
  click,
  dialog,
  field,
  http,
  listRequest,
  openForm,
  openWith,
  page,
  pageOf,
  PRODUCTS,
  product,
  settled,
  text,
  type,
} from './products-testing';

beforeEach(() => installWebLocks());
afterEach(() => {
  page().remove();
  removeWebLocks();
});

const get = () => http().expectOne({ method: 'GET', url: `${PRODUCTS}/1` });
const put = () => http().expectOne({ method: 'PUT', url: `${PRODUCTS}/1` });

describe('the form of a listed product', () => {
  it('shouldLoadWhatIsStoredNow_insteadOfTheRow', async () => {
    await openWith([product()]);

    await click('Edytuj Ser');
    expect(text()).toContain('Wczytywanie…');
    await click('Zapisz');
    http().expectNone({ method: 'PUT', url: `${PRODUCTS}/1` });
    get().flush(product({ name: 'Ser nowy', version: 9 }));
    await settled();

    expect(text()).not.toContain('Wczytywanie…');
    expect(field('product-name').value).toBe('Ser nowy');
    await click('Zapisz');
    expect(put().request.body).toMatchObject({ version: 9 });
  });

  it('shouldOfferRetry_whenItCannotBeLoaded', async () => {
    await openWith([product()]);
    await click('Edytuj Ser');

    fail(get(), 500, 'INTERNAL_SERVER_ERROR');
    await settled();
    expect(text()).toContain('Nie udało się pobrać danych. INTERNAL_SERVER_ERROR.');
    await click('Spróbuj ponownie');
    get().flush(product());
    await settled();

    expect(field('product-name').value).toBe('Ser');
  });
});

describe('the list after a conflict', () => {
  it('shouldBeLoadedAgain_whenTheDialogCloses', async () => {
    await openWith([product()]);
    await openForm();
    await type('product-name', 'Mój ser');
    await click('Zapisz');
    fail(put(), 409, 'CONFLICT');
    await settled();

    await click('Anuluj');
    await click('Porzuć zmiany');

    expect(dialog()).toBeUndefined();
    listRequest().flush(pageOf([product()]));
  });

  it('shouldStayAsItIs_whenTheDialogClosesWithoutOne', async () => {
    await openWith([product()]);
    await openForm();

    await click('Anuluj');

    http().verify();
  });
});
