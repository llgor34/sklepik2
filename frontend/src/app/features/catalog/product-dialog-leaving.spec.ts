import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { settle } from '@core/auth/auth-testing';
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
  pressEscape,
  PRODUCTS,
  product,
  settled,
  text,
  type,
  url,
} from './products-testing';

beforeEach(() => installWebLocks());
afterEach(() => {
  page().remove();
  removeWebLocks();
});

const QUESTION = 'Masz niezapisane zmiany. Porzucić je?';

/** The sorted list, reached from the unsorted one, with the form of a product open. */
async function sortedWithForm(): Promise<void> {
  await openWith([product()]);
  page().querySelectorAll('th button')[1].dispatchEvent(new Event('click'));
  await settled();
  listRequest().flush(pageOf([product()]));
  await settled();
  await openForm();
}

async function back(): Promise<void> {
  TestBed.inject(Location).back();
  await settle(20);
  await settled();
}

describe('the back button with an open form', () => {
  it('shouldCloseTheFormAndLeaveTheList_whenNothingWasChanged', async () => {
    await sortedWithForm();

    await back();

    expect(dialog()).toBeUndefined();
    expect(url()).toBe('/produkty?sort=code,asc');
    expect(TestBed.inject(Location).path()).toBe('/produkty?sort=code,asc');
    http().verify();
    await back();
    expect(url()).toBe('/produkty');
  });

  it('shouldAskAndKeepOrCloseTheForm_whenThereAreChanges', async () => {
    await sortedWithForm();
    await type('product-name', 'x');

    await back();
    expect(text()).toContain(QUESTION);
    expect(url()).toBe('/produkty?sort=code,asc');
    await click('Wróć do formularza');
    expect(field('product-name').value).toBe('x');

    await back();
    await click('Porzuć zmiany');
    expect(dialog()).toBeUndefined();
    expect(url()).toBe('/produkty?sort=code,asc');
    http().verify();
  });
});

describe('leaving while saving', () => {
  it('shouldBlockTheFormAndStay_untilTheAnswerIsThere', async () => {
    await openWith([product()]);
    await openForm();
    await type('product-name', 'x');
    await click('Zapisz');

    expect(page().querySelector('.fields')?.hasAttribute('inert')).toBe(true);
    await click('Anuluj');
    await pressEscape(page().querySelector('form')!);
    expect(await TestBed.inject(Router).navigateByUrl('/inna')).toBe(false);
    const reload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(true);
    expect(dialog()).toBeDefined();
    expect(text()).toContain('Poczekaj na odpowiedź serwera.');

    http()
      .expectOne({ method: 'PUT', url: `${PRODUCTS}/1` })
      .flush(product());
    listRequest().flush(pageOf([product()]));
    await settled();
    expect(dialog()).toBeUndefined();
  });
});
