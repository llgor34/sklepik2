import { Component, computed, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { ButtonDirective } from 'primeng/button';
import { Drawer } from 'primeng/drawer';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { debounceTime, Subject } from 'rxjs';
import { FilterControl } from './columns';
import { injectCompact } from './compact';
import { Sort, sortText } from './list-query';
import { ListState } from './list-state';

export interface SortChoice {
  readonly value: string;
  readonly label: string;
}

export const SEARCH_DELAY_MS = 300;
const ALL = { value: '', label: 'Wszystkie' };

/**
 * The search field and the other filters. On small screens the others, and the sorting, are in a
 * sheet at the bottom (spec §07).
 */
@Component({
  imports: [ButtonDirective, Drawer, FormsModule, InputText, NgTemplateOutlet, Select],
  selector: 'app-list-filters',
  styleUrl: './list-filters.css',
  templateUrl: './list-filters.html',
})
export class ListFilters<T> {
  readonly list = input.required<ListState<T>>();
  readonly controls = input.required<readonly FilterControl[]>();
  readonly sortChoices = input<readonly SortChoice[]>([]);

  protected readonly compact = injectCompact();
  protected readonly open = signal(false);
  protected readonly searches = computed(() => this.controls().filter((c) => c.kind === 'search'));
  // "Wszystkie" is an option of its own: a clear icon is too small to touch.
  protected readonly selects = computed(() =>
    this.controls()
      .filter((c) => c.kind === 'select')
      .map((c) => ({ ...c, options: [ALL, ...(c.options ?? [])] })),
  );
  protected readonly values = computed<Partial<Record<string, string>>>(
    () => this.list().query().filters,
  );
  protected readonly sort = computed(() => sortText(this.list().query().sort));
  protected readonly chosen = computed(
    () => this.selects().filter((c) => this.values()[c.name]).length,
  );

  private readonly typed = new Subject<{ name: string; value: string }>();

  constructor() {
    this.typed
      .pipe(debounceTime(SEARCH_DELAY_MS), takeUntilDestroyed())
      .subscribe(({ name, value }) => this.list().setFilter(name, value, true));
  }

  protected type(name: string, event: Event): void {
    this.typed.next({ name, value: (event.target as HTMLInputElement).value });
  }

  protected setSort(value: string): void {
    const [field, direction] = value.split(',');
    this.list().setSort({ field, direction } as Sort);
  }
}
