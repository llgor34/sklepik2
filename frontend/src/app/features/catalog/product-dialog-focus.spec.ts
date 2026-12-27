import { fail } from '@core/auth/auth-testing';
import { installWebLocks, removeWebLocks } from '@core/auth/session-testing';
import {
  button,
  choose,
  click,
  dialog,
  field,
  http,
  listRequest,
  openForm,
  openWith,
  page,
  pageOf,
  pressEscape,
  PRODUCTS,
  product,
  settled,
  shown,
  text,
  type,
} from './products-testing';

beforeEach(() => installWebLocks());
afterEach(() => {
  page().remove();
  removeWebLocks();
});

const put = () => http().expectOne({ method: 'PUT', url: `${PRODUCTS}/1` });
const select = (name: string) =>
  page().querySelector(`[aria-labelledby^="product-${name}-label"]`)!;

describe('where the focus goes', () => {
  it('shouldGoToTheFirstField_whenTheFormOpens', async () => {
    await openWith([product()]);

    await openForm();

    expect(document.activeElement).toBe(field('product-name'));
  });

  it('shouldGoToAWrongListOfOptions_andMarkIt', async () => {
    await openWith([]);
    await click('Dodaj produkt');
    await type('product-name', 'Cola');
    await type('product-code', '590-2');
    await choose('categoryId', 3);
    await type('product-price', '4,5');
    await type('product-cost', '2');
    await type('product-stock', '1');
    expect(select('taxRate').getAttribute('aria-invalid')).not.toBe('true');

    await click('Zapisz');

    expect(document.activeElement).toBe(select('taxRate'));
    expect(select('taxRate').getAttribute('aria-invalid')).toBe('true');
    expect(select('unit').getAttribute('aria-invalid')).toBe('false');
  });
});

describe('the focus after a refused save', () => {
  it('shouldStayOnZapisz_withEscapeStillWorking', async () => {
    await openWith([product()]);
    await openForm();
    await type('product-name', 'x');
    button('Zapisz').focus();

    await click('Zapisz');
    // A disabled button would drop the focus.
    expect(button('Zapisywanie…').disabled).toBe(false);
    expect(button('Zapisywanie…').getAttribute('aria-disabled')).toBe('true');
    expect(button('Anuluj').disabled).toBe(false);
    fail(put(), 500, 'INTERNAL_SERVER_ERROR');
    await settled();

    expect(document.activeElement).toBe(button('Zapisz'));
    await pressEscape(button('Zapisz'));
    expect(text()).toContain('Masz niezapisane zmiany');
    await click('Wróć do formularza');
    expect(document.activeElement?.closest('form')).not.toBeNull();
  });

  it('shouldLeaveTheFieldForZapisz_whenSentWithEnter', async () => {
    await openWith([product()]);
    await openForm();
    field('product-name').focus();

    page()
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await settled();

    expect(document.activeElement).toBe(button('Zapisywanie…'));
  });
});

describe('the focus in the list', () => {
  it('shouldStayOnDezaktywuj_whileTheAnswerIsAwaited', async () => {
    await openWith([product()]);
    button('Dezaktywuj Ser').focus();

    await click('Dezaktywuj Ser');
    await click('Dezaktywuj Ser');

    expect(button('Dezaktywuj Ser').disabled).toBe(false);
    expect(document.activeElement).toBe(button('Dezaktywuj Ser'));
    http()
      .expectOne(`${PRODUCTS}/1/active`)
      .flush(product({ active: false }));
    listRequest().flush(pageOf([product({ active: false })]));
    await settled();
    expect(shown).toHaveLength(1);
    expect(dialog()).toBeUndefined();
  });

  it('shouldStayInTheList_whenTheRowDisappears', async () => {
    await openWith([product()]);
    button('Dezaktywuj Ser').focus();

    await click('Dezaktywuj Ser');
    http()
      .expectOne(`${PRODUCTS}/1/active`)
      .flush(product({ active: false }));
    listRequest().flush(pageOf([]));
    await settled();

    expect(document.activeElement).toBe(page().querySelector('app-data-list'));
  });
});
