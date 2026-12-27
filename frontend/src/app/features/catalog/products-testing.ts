import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { settle } from '@core/auth/auth-testing';
import { httpProviders, loggedIn } from '@core/auth/session-testing';
import { FORM_PAGE } from '@shared/form/unsaved-changes';
import { Messages } from '@shared/messages/messages';
import { ToastMessageOptions } from 'primeng/api';
import { Product } from './product-api';
import { ProductDialog } from './product-dialog';
import { Products } from './products';

export const PRODUCTS = '/api/v1/products';
export const CATEGORIES = '/api/v1/categories';
export const SAUCES = { id: 3, name: 'Sosy' };

export function product(values: Partial<Product> = {}): Product {
  return {
    id: 1,
    version: 4,
    name: 'Ser',
    code: '590-1',
    category: SAUCES,
    unit: 'PCS',
    price: 1250,
    cost: 700,
    taxRate: 'VAT_8',
    stock: 12,
    lowStockLimit: null,
    active: true,
    ...values,
  };
}

export const pageOf = (items: Product[], total = items.length, page = 0) => ({
  items,
  page,
  size: 20,
  total,
});

export let harness: RouterTestingHarness;
export let shown: ToastMessageOptions[];

export async function settled(): Promise<void> {
  await settle();
  await harness.fixture.whenStable();
}

export async function open(url = '/produkty'): Promise<void> {
  TestBed.configureTestingModule({
    providers: [
      ...httpProviders,
      provideRouter(
        [
          { path: 'produkty', component: Products, ...FORM_PAGE },
          { path: 'inna', component: Products },
        ],
        withRouterConfig({ canceledNavigationResolution: 'computed' }),
      ),
      provideLocationMocks(),
    ],
  });
  await loggedIn();
  shown = [];
  TestBed.inject(Messages).source.messageObserver.subscribe((message) =>
    shown.push(...[message].flat()),
  );
  harness = await RouterTestingHarness.create(url);
  TestBed.inject(Router).setUpLocationChangeListener();
  document.body.appendChild(harness.fixture.nativeElement);
  await settled();
}

export const http = () => TestBed.inject(HttpTestingController);
export const url = () => TestBed.inject(Router).url;
export const page = () => harness.fixture.nativeElement as HTMLElement;
export const text = () => page().textContent?.replace(/\s+/g, ' ') ?? '';

/** The pending request of a list of products; `query` is its address after `?`. */
export function listRequest(): TestRequest & { query: string } {
  const request = http().expectOne((r) => r.url === PRODUCTS && r.method === 'GET');
  return Object.assign(request, { query: request.request.params.toString() });
}

/** Opens the page and answers its two first requests. */
export async function openWith(products: Product[], address?: string): Promise<void> {
  await open(address);
  http().expectOne(CATEGORIES).flush([SAUCES]);
  listRequest().flush(pageOf(products));
  await settled();
}

export async function click(label: string): Promise<void> {
  const button = [...page().querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  );
  if (!button) {
    throw new Error(`no button ${label}`);
  }
  button.click();
  await settled();
}

export const dialog = () =>
  harness.fixture.debugElement.query(By.directive(ProductDialog))
    ?.componentInstance as ProductDialog;

export const field = (id: string) => page().querySelector<HTMLInputElement>(`#${id}`)!;

export async function type(id: string, value: string): Promise<void> {
  field(id).value = value;
  field(id).dispatchEvent(new Event('input'));
  await settled();
}

/** Chooses in a list of options, as `p-select` reports it. */
export async function choose(name: 'categoryId' | 'unit' | 'taxRate', value: unknown) {
  const control = dialog()['form'].controls[name];
  control.setValue(value as never);
  control.markAsDirty();
  await settled();
}

/** Opens the form of a listed product and answers the request for what is stored now. */
export async function openForm(stored: Product = product()): Promise<void> {
  await click('Edytuj Ser');
  http().expectOne(`${PRODUCTS}/${stored.id}`).flush(stored);
  await settled();
}

export async function pressEscape(on: Element): Promise<void> {
  on.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  );
  await settled();
}

export const button = (label: string) =>
  [...page().querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  )!;
