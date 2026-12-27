import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { fail, problem, settle } from '@core/auth/auth-testing';
import { installWebLocks, removeWebLocks } from '@core/auth/session-testing';
import {
  CATEGORIES,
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
  PRODUCTS,
  product,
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
});

const errorOf = (name: string) =>
  page().querySelector(`#product-${name}-error`)?.textContent?.trim();

async function fillNewProduct(): Promise<void> {
  await openWith([]);
  await click('Dodaj produkt');
  await type('product-name', ' Cola ');
  await type('product-code', '590-2');
  await choose('categoryId', 3);
  await type('product-price', '4,5');
  await type('product-cost', '2,13');
  await choose('taxRate', 'VAT_23');
  await type('product-stock', '-1,5');
}

describe('adding a product', () => {
  it('shouldSendGroszeAndNumbers_whenTheFormIsFilled', async () => {
    await fillNewProduct();

    await click('Zapisz');
    const request = http().expectOne({ method: 'POST', url: PRODUCTS });
    expect(request.request.body).toEqual({
      name: 'Cola',
      code: '590-2',
      categoryId: 3,
      unit: 'PCS',
      price: 450,
      cost: 213,
      taxRate: 'VAT_23',
      stock: -1.5,
      lowStockLimit: null,
    });
    request.flush(product({ name: 'Cola' }));
    listRequest().flush(pageOf([product({ name: 'Cola' })]));
    await settled();

    expect(dialog()).toBeUndefined();
    expect(shown[0].summary).toBe('Zapisano produkt „Cola”.');
  });

  it('shouldHaveNoPriceAndAskForTheCostPer100_whenMeasuredInGrams', async () => {
    await fillNewProduct();

    await choose('unit', 'G');

    expect(field('product-price')).toBeNull();
    expect(text()).toContain('Koszt za 100 g (zł)');
    expect(text()).toContain('Stan (g)');
    await click('Zapisz');
    const request = http().expectOne({ method: 'POST', url: PRODUCTS });
    expect(request.request.body).toMatchObject({ unit: 'G', price: null, cost: 213 });
  });
});

describe('wrong fields of a new product', () => {
  it('shouldExplainEachFieldAndSendNothing_whenFieldsAreWrong', async () => {
    await openWith([]);
    await click('Dodaj produkt');
    await type('product-price', '1,234');

    await click('Zapisz');

    expect(errorOf('name')).toBe('Pole jest wymagane.');
    expect(errorOf('categoryId')).toBe('Pole jest wymagane.');
    expect(errorOf('taxRate')).toBe('Pole jest wymagane.');
    expect(errorOf('price')).toBe('Wpisz kwotę, np. 12,50.');
    expect(field('product-name').getAttribute('aria-invalid')).toBe('true');
    expect(field('product-name').getAttribute('aria-describedby')).toBe('product-name-error');
    expect(document.activeElement).toBe(field('product-name'));
    http().expectNone({ method: 'POST', url: PRODUCTS });
  });

  it('shouldPutTheBackendsErrorNextToItsField', async () => {
    await fillNewProduct();
    await click('Zapisz');

    http()
      .expectOne({ method: 'POST', url: PRODUCTS })
      .flush(
        {
          ...problem(400, 'BAD_REQUEST'),
          errors: [{ field: 'code', message: 'Ten kod ma już inny produkt.' }],
        },
        { status: 400, statusText: 'x' },
      );
    await settled();

    expect(errorOf('code')).toBe('Ten kod ma już inny produkt.');
    expect(document.activeElement).toBe(field('product-code'));
    await type('product-code', '590-3');
    expect(errorOf('code')).toBeUndefined();
  });
});

describe('a new category while adding a product', () => {
  it('shouldAddACategoryAndChooseIt', async () => {
    await openWith([]);
    await click('Dodaj produkt');
    await click('Nowa kategoria');
    await type('category-name', ' Napoje ');

    const category = document.querySelectorAll('app-category-form button[type=submit]')[0];
    (category as HTMLButtonElement).click();
    await settled();
    const request = http().expectOne({ method: 'POST', url: CATEGORIES });
    expect(request.request.body).toEqual({ name: 'Napoje' });
    request.flush({ id: 9, name: 'Napoje' });
    await settled();

    expect(page().querySelector('app-category-form')).toBeNull();
    expect(dialog()['form'].controls.categoryId.value).toBe(9);
  });
});

describe('changing a product', () => {
  const edit = async () => {
    await openWith([product({ lowStockLimit: 2.5 })]);
    await openForm(product({ lowStockLimit: 2.5 }));
  };
  const put = () => http().expectOne({ method: 'PUT', url: `${PRODUCTS}/1` });

  it('shouldShowTheStoredValuesAndSendTheVersionRead', async () => {
    await edit();

    expect(field('product-price').value).toBe('12,50');
    expect(field('product-lowStockLimit').value).toBe('2,5');
    await click('Zapisz');

    expect(put().request.body).toMatchObject({ version: 4, price: 1250, stock: 12 });
  });

  it('shouldExplainAConflictAndLoadTheCurrentVersion', async () => {
    await edit();
    await type('product-name', 'Mój ser');
    await click('Zapisz');
    fail(put(), 409, 'CONFLICT');
    await settled();

    expect(text()).toContain('CONFLICT.');
    expect(field('product-name').value).toBe('Mój ser');
    await click('Wczytaj aktualną wersję');
    http()
      .expectOne(`${PRODUCTS}/1`)
      .flush(product({ name: 'Ser żółty', version: 7 }));
    await settled();

    expect(field('product-name').value).toBe('Ser żółty');
    expect(text()).not.toContain('CONFLICT.');
    await click('Zapisz');
    expect(put().request.body).toMatchObject({ version: 7, name: 'Ser żółty' });
  });
});

const press = async () => {
  field('product-name').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  );
  await settled();
};

describe('losing changes', () => {
  it('shouldCloseAtOnce_whenNothingWasChanged', async () => {
    await openWith([product()]);
    await openForm();

    await click('Anuluj');

    expect(dialog()).toBeUndefined();
  });

  it('shouldAskFirst_andStayOrCloseAsAnswered', async () => {
    await openWith([product()]);
    await openForm();
    await type('product-name', 'x');

    await press();
    expect(text()).toContain('Masz niezapisane zmiany. Porzucić je?');
    await click('Wróć do formularza');
    expect(field('product-name').value).toBe('x');

    await click('Anuluj');
    await click('Porzuć zmiany');
    expect(dialog()).toBeUndefined();
  });
});

describe('losing changes by leaving', () => {
  it('shouldAskBeforeAnotherPageOpens_andBeforeAReload', async () => {
    await openWith([product()]);
    await openForm();
    await type('product-name', 'x');
    const reload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(true);

    const leaving = TestBed.inject(Router).navigateByUrl('/inna');
    // The application is not stable while the navigation waits for the answer.
    await settle(20);
    expect(url()).toBe('/produkty');
    await click('Wróć do formularza');

    expect(await leaving).toBe(false);
    expect(dialog()).toBeDefined();
  });
});
