import { computed, inject, Signal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { toAppError } from '@core/errors/to-app-error';
import {
  catchError,
  combineLatest,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import {
  ListConfig,
  ListQuery,
  PageResult,
  paramsFromQuery,
  queryFromParams,
  Sort,
} from './list-query';

export interface ListState<T> {
  readonly config: ListConfig;
  readonly query: Signal<ListQuery>;
  /** The last page loaded; kept on screen while the next one is loading. */
  readonly result: Signal<PageResult<T> | null>;
  readonly loading: Signal<boolean>;
  readonly error: Signal<string | null>;
  reload(): void;
  /** A `typed` value replaces the entry in the browser's history, a chosen one adds one. */
  setFilter(name: string, value: string | null, typed?: boolean): void;
  clearFilters(): void;
  setSort(sort: Sort): void;
  setPage(page: number): void;
}

type Load<T> = (query: ListQuery) => Observable<PageResult<T>>;
type Go = (next: ListQuery, replaceUrl?: boolean) => void;

/**
 * The state of one list page: the address says what to show, `load` fetches it. Call it in the
 * component's field initialiser.
 */
export function injectList<T>(config: ListConfig, load: Load<T>): ListState<T> {
  const { query, go } = injectAddress(config);
  const reloads = new Subject<void>();
  return {
    config,
    query,
    ...injectPages(query, reloads, load, go),
    ...changes(query, go),
    reload: () => reloads.next(),
  };
}

function injectAddress(config: ListConfig) {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const params = toSignal(route.queryParamMap, { requireSync: true });
  const query = computed(() => queryFromParams(params(), config));
  const go: Go = (next, replaceUrl = false) =>
    void router.navigate([], {
      relativeTo: route,
      queryParams: paramsFromQuery(next, config),
      replaceUrl,
    });
  return { query, go };
}

function injectPages<T>(
  query: Signal<ListQuery>,
  reloads: Observable<void>,
  load: Load<T>,
  go: Go,
) {
  const result = signal<PageResult<T> | null>(null);
  const loading = signal(true);
  const error = signal<string | null>(null);

  combineLatest([toObservable(query), reloads.pipe(startWith(undefined))])
    .pipe(
      tap(() => {
        loading.set(true);
        error.set(null);
      }),
      switchMap(([asked]) => answer(asked, load)),
      takeUntilDestroyed(),
    )
    .subscribe(({ asked, page, message }) => {
      // Past the end, for example when the last entry of the last page is gone.
      if (page && page.items.length === 0 && page.page > 0) {
        go({ ...asked, page: Math.max(0, Math.ceil(page.total / page.size) - 1) }, true);
        return;
      }
      result.set(page);
      error.set(message);
      loading.set(false);
    });

  return { result, loading, error };
}

function answer<T>(asked: ListQuery, load: Load<T>) {
  return load(asked).pipe(
    map((page) => ({ asked, page, message: null })),
    catchError((failure: unknown) =>
      of({ asked, page: null, message: toAppError(failure).message }),
    ),
  );
}

// Every change but the page starts again at the first page.
function changes(query: Signal<ListQuery>, go: Go) {
  return {
    setFilter: (name: string, value: string | null, typed = false) => {
      const filters = { ...query().filters };
      delete filters[name];
      if (value?.trim()) {
        filters[name] = value;
      }
      go({ ...query(), filters, page: 0 }, typed);
    },
    clearFilters: () => go({ ...query(), filters: {}, page: 0 }),
    setSort: (sort: Sort) => go({ ...query(), sort, page: 0 }),
    setPage: (page: number) => go({ ...query(), page }),
  };
}
