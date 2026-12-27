import { Component, computed, inject, signal } from '@angular/core';
import { toAppError } from '@core/errors/to-app-error';
import { Column, FilterControl } from '@shared/list/columns';
import { DataList } from '@shared/list/data-list';
import { injectList } from '@shared/list/list-state';
import { Messages } from '@shared/messages/messages';
import { ButtonDirective } from 'primeng/button';
import { Categories } from './categories';
import { Product, ProductApi } from './product-api';
import { ProductDialog } from './product-dialog';
import { PRODUCT_COLUMNS, PRODUCT_LIST, productFilters } from './product-list';

@Component({
  imports: [ButtonDirective, DataList, ProductDialog],
  selector: 'app-products',
  providers: [Categories],
  styleUrl: './products.css',
  templateUrl: './products.html',
})
export class Products {
  private readonly api = inject(ProductApi);
  private readonly messages = inject(Messages);
  private readonly categories = inject(Categories);

  protected readonly list = injectList(PRODUCT_LIST, (query) => this.api.list(query));
  protected readonly columns: readonly Column<Product>[] = PRODUCT_COLUMNS;
  protected readonly filters = computed<FilterControl[]>(() =>
    productFilters(this.categories.all()),
  );
  /** The open dialog: a product to change, `'new'`, or none. */
  protected readonly editing = signal<Product | 'new' | null>(null);
  protected readonly edited = computed(() => {
    const editing = this.editing();
    return editing === 'new' ? null : editing;
  });
  /** Products whose deactivation or activation is on its way. */
  protected readonly busy = signal<ReadonlySet<number>>(new Set());

  protected saved(product: Product): void {
    this.editing.set(null);
    this.messages.success(`Zapisano produkt „${product.name}”.`);
    this.list.reload();
  }

  protected closed(outdated: boolean): void {
    this.editing.set(null);
    if (outdated) {
      this.list.reload();
    }
  }

  /** No question beforehand; "Cofnij" in the message activates the product again. */
  protected toggle(product: Product): void {
    if (this.busy().has(product.id)) {
      return;
    }
    const active = !product.active;
    this.change(product.id, active, () => {
      if (active) {
        this.messages.success(`Aktywowano „${product.name}”.`);
      } else {
        this.messages.success(`Dezaktywowano „${product.name}”.`, () =>
          this.change(product.id, true),
        );
      }
    });
  }

  private change(id: number, active: boolean, done?: () => void): void {
    this.setBusy(id, true);
    this.api.setActive(id, active).subscribe({
      next: () => {
        this.setBusy(id, false);
        done?.();
        this.list.reload();
      },
      error: (failure: unknown) => {
        this.setBusy(id, false);
        this.messages.error(toAppError(failure).message);
        this.list.reload();
      },
    });
  }

  private setBusy(id: number, busy: boolean): void {
    this.busy.update((ids) => {
      const next = new Set(ids);
      if (busy) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }
}
