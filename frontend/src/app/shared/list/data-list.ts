import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, TemplateRef } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Column, FilterControl } from './columns';
import { injectCompact } from './compact';
import { ListFilters, SortChoice } from './list-filters';
import { ListState } from './list-state';

/**
 * A list with its filters, sorting and pages: a table on computers, cards below 1024 px. The
 * content `<ng-template let-row>` holds the buttons of one row. The first column names the row.
 */
@Component({
  imports: [ButtonDirective, ListFilters, NgTemplateOutlet],
  selector: 'app-data-list',
  styleUrl: './data-list.css',
  templateUrl: './data-list.html',
})
export class DataList<T extends { readonly id: number }> {
  readonly list = input.required<ListState<T>>();
  readonly columns = input.required<readonly Column<T>[]>();
  readonly filters = input<readonly FilterControl[]>([]);
  /** For screen readers, the name of the table. */
  readonly label = input.required<string>();
  /** Shown when there is nothing at all, without any filter. */
  readonly emptyText = input.required<string>();

  protected readonly actions = contentChild.required<TemplateRef<{ $implicit: T }>>(TemplateRef);
  protected readonly compact = injectCompact();

  protected readonly filtered = computed(() => Object.keys(this.list().query().filters).length > 0);
  protected readonly pages = computed(() => {
    const result = this.list().result();
    return result ? Math.max(1, Math.ceil(result.total / result.size)) : 1;
  });
  protected readonly sortChoices = computed<SortChoice[]>(() =>
    this.columns().flatMap(({ header, sort }) =>
      sort
        ? [
            { value: `${sort},asc`, label: `${header}: rosnąco` },
            { value: `${sort},desc`, label: `${header}: malejąco` },
          ]
        : [],
    ),
  );

  protected ariaSort(column: Column<T>): 'ascending' | 'descending' | null {
    const { field, direction } = this.list().query().sort;
    if (column.sort !== field) {
      return null;
    }
    return direction === 'asc' ? 'ascending' : 'descending';
  }

  protected sortBy(field: string): void {
    const sort = this.list().query().sort;
    const direction = sort.field === field && sort.direction === 'asc' ? 'desc' : 'asc';
    this.list().setSort({ field, direction });
  }
}
