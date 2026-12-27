import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from '@core/api/api-base-url';
import { AppError, ERROR_MESSAGES } from '@core/errors/app-error';
import { ListQuery, PageResult, requestParams } from '@shared/list/list-query';
import { Unit } from '@shared/quantity/quantity';
import { map, Observable } from 'rxjs';

export type TaxRate = 'VAT_23' | 'VAT_8' | 'VAT_5' | 'VAT_0' | 'EXEMPT';

export interface Category {
  readonly id: number;
  readonly name: string;
}

/** What the form sends; money in grosze. */
export interface ProductInput {
  readonly name: string;
  readonly code: string;
  readonly categoryId: number;
  readonly unit: Unit;
  /** `null` exactly for g and ml. */
  readonly price: number | null;
  /** For one piece, or for 100 g or 100 ml. */
  readonly cost: number;
  readonly taxRate: TaxRate;
  readonly stock: number;
  readonly lowStockLimit: number | null;
  /** The version that was read; only a change sends it. */
  readonly version?: number;
}

export interface Product extends Omit<ProductInput, 'categoryId' | 'version'> {
  readonly id: number;
  readonly version: number;
  readonly category: Category;
  readonly active: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProductApi {
  private readonly http = inject(HttpClient);
  private readonly products = `${inject(API_BASE_URL)}/products`;
  private readonly categoriesUrl = `${inject(API_BASE_URL)}/categories`;

  list(query: ListQuery): Observable<PageResult<Product>> {
    return this.http
      .get<unknown>(this.products, { params: requestParams(query) })
      .pipe(map((body) => checked(body, isPage)));
  }

  get(id: number): Observable<Product> {
    return this.http
      .get<unknown>(`${this.products}/${id}`)
      .pipe(map((body) => checked(body, isProduct)));
  }

  add(input: ProductInput): Observable<Product> {
    return this.http
      .post<unknown>(this.products, input)
      .pipe(map((body) => checked(body, isProduct)));
  }

  change(id: number, input: ProductInput): Observable<Product> {
    return this.http
      .put<unknown>(`${this.products}/${id}`, input)
      .pipe(map((body) => checked(body, isProduct)));
  }

  setActive(id: number, active: boolean): Observable<Product> {
    return this.http
      .put<unknown>(`${this.products}/${id}/active`, { active })
      .pipe(map((body) => checked(body, isProduct)));
  }

  categories(): Observable<readonly Category[]> {
    return this.http
      .get<unknown>(this.categoriesUrl)
      .pipe(map((body) => checked(body, isCategories)));
  }

  addCategory(name: string): Observable<Category> {
    return this.http
      .post<unknown>(this.categoriesUrl, { name })
      .pipe(map((body) => checked(body, isCategory)));
  }
}

function checked<T>(body: unknown, is: (body: unknown) => body is T): T {
  if (!is(body)) {
    throw new AppError('invalid-response', ERROR_MESSAGES['invalid-response']);
  }
  return body;
}

function isCategory(body: unknown): body is Category {
  const candidate = body as Partial<Category> | null;
  return typeof candidate?.id === 'number' && typeof candidate.name === 'string';
}

function isCategories(body: unknown): body is Category[] {
  return Array.isArray(body) && body.every(isCategory);
}

function isProduct(body: unknown): body is Product {
  const candidate = body as Partial<Product> | null;
  return (
    typeof candidate?.id === 'number' &&
    typeof candidate.version === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.cost === 'number' &&
    typeof candidate.stock === 'number' &&
    isCategory(candidate.category)
  );
}

function isPage(body: unknown): body is PageResult<Product> {
  const candidate = body as Partial<PageResult<unknown>> | null;
  return (
    Array.isArray(candidate?.items) &&
    candidate.items.every(isProduct) &&
    typeof candidate.total === 'number'
  );
}
