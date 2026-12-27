import { ParamMap, Params } from '@angular/router';

export interface Sort {
  readonly field: string;
  readonly direction: 'asc' | 'desc';
}

/** What is asked of a list. It lives in the address, so back, reload and links keep it. */
export interface ListQuery {
  /** From 0; the address counts from 1. */
  readonly page: number;
  readonly sort: Sort;
  readonly filters: Readonly<Record<string, string>>;
}

export interface ListConfig {
  /** The backend's default order. */
  readonly defaultSort: Sort;
  readonly sortFields: readonly string[];
  /** Query parameter to what its value has to look like; the names are the backend's. */
  readonly filters: Readonly<Record<string, RegExp>>;
}

/** One page as the backend answers it. */
export interface PageResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly total: number;
}

export function sortText(sort: Sort): string {
  return `${sort.field},${sort.direction}`;
}

/** Leaves out what the address may hold but the list does not know, typed by hand or old. */
export function queryFromParams(params: ParamMap, config: ListConfig): ListQuery {
  const filters: Record<string, string> = {};
  for (const [name, valid] of Object.entries(config.filters)) {
    const value = params.get(name);
    if (value?.trim() && valid.test(value)) {
      filters[name] = value;
    }
  }
  const page = Number(params.get('page') ?? '1');
  return {
    page: Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page - 1 : 0,
    sort: sortFrom(params.get('sort'), config),
    filters,
  };
}

function sortFrom(text: string | null, config: ListConfig): Sort {
  const [field, direction] = (text ?? '').split(',');
  if (config.sortFields.includes(field) && (direction === 'asc' || direction === 'desc')) {
    return { field, direction };
  }
  return config.defaultSort;
}

/** For the address: the first page and the default order are left out. */
export function paramsFromQuery(query: ListQuery, config: ListConfig): Params {
  const params: Params = { ...query.filters };
  if (query.page > 0) {
    params['page'] = String(query.page + 1);
  }
  if (sortText(query.sort) !== sortText(config.defaultSort)) {
    params['sort'] = sortText(query.sort);
  }
  return params;
}

/** For the request. */
export function requestParams(query: ListQuery): Record<string, string> {
  return { ...query.filters, page: String(query.page), sort: sortText(query.sort) };
}
