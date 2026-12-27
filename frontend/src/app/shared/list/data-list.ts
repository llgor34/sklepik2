import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  ElementRef,
  inject,
  input,
  TemplateRef,
} from '@angular/core';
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
  // It takes the focus after a change of page, and when the focused row or button is gone.
  host: {
    tabindex: '-1',
    '(focusin)': 'focused = true',
    '(focusout)': 'leaving($event)',
  },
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

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected focused = false;
  private turned = false;

  constructor() {
    afterRenderEffect(() => {
      this.list().result();
      if (this.list().loading()) {
        return;
      }
      if (this.turned) {
        this.turned = false;
        this.host.scrollIntoView?.();
        this.host.focus({ preventScroll: true });
      } else if (this.focused && document.activeElement === document.body) {
        this.host.focus({ preventScroll: true });
      }
    });
  }

  protected turn(page: number): void {
    this.turned = true;
    this.list().setPage(page);
  }

  // A removed element names no other one, so the list still counts as focused then.
  protected leaving(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (to && !this.host.contains(to)) {
      this.focused = false;
    }
  }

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
