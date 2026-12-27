import { inject, Injectable, signal } from '@angular/core';
import { toAppError } from '@core/errors/to-app-error';
import { Observable, tap } from 'rxjs';
import { Category, ProductApi } from './product-api';

/** The categories of one product page, shared by its filter and its form. */
@Injectable()
export class Categories {
  private readonly api = inject(ProductApi);

  readonly all = signal<readonly Category[]>([]);
  readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.api.categories().subscribe({
      next: (categories) => this.all.set(categories),
      error: (failure: unknown) => this.error.set(toAppError(failure).message),
    });
  }

  add(name: string): Observable<Category> {
    return this.api
      .addCategory(name)
      .pipe(
        tap((added) =>
          this.all.update((all) =>
            [...all, added].sort((a, b) => a.name.localeCompare(b.name, 'pl')),
          ),
        ),
      );
  }
}
