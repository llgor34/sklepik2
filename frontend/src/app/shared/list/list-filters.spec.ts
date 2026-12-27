import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { settle } from '@core/auth/auth-testing';
import { Select } from 'primeng/select';
import { ListFilters, SEARCH_DELAY_MS } from './list-filters';
import { ListState } from './list-state';

async function render() {
  const setFilter = vi.fn();
  const list = {
    query: signal({ page: 0, sort: { field: 'name', direction: 'asc' }, filters: {} }),
    setFilter,
  } as unknown as ListState<unknown>;
  const fixture = TestBed.createComponent(ListFilters<unknown>);
  fixture.componentRef.setInput('list', list);
  fixture.componentRef.setInput('controls', [
    { name: 'phrase', label: 'Szukaj', kind: 'search' },
    { name: 'kind', label: 'Rodzaj', kind: 'select', options: [{ value: 'a', label: 'A' }] },
  ]);
  await fixture.whenStable();
  return { fixture, setFilter };
}

describe('list filters', () => {
  it('shouldMarkATypedFilterAsTyped_whateverItsName', async () => {
    const { fixture, setFilter } = await render();
    const field = (fixture.nativeElement as HTMLElement).querySelector('input')!;

    field.value = 'x';
    field.dispatchEvent(new Event('input'));
    await settle(SEARCH_DELAY_MS + 50);

    expect(setFilter).toHaveBeenCalledWith('phrase', 'x', true);
  });

  it('shouldOfferWszystkieFirst_andNoClearIcon', async () => {
    const { fixture, setFilter } = await render();
    const select = fixture.debugElement.query(By.directive(Select));
    const component = select.componentInstance as Select;

    expect(component.showClear).toBeFalsy();
    expect(component.options?.[0]).toEqual({ value: '', label: 'Wszystkie' });
    select.triggerEventHandler('ngModelChange', '');
    expect(setFilter).toHaveBeenCalledWith('kind', '');
  });
});
