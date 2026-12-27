import { convertToParamMap } from '@angular/router';
import { ListConfig, paramsFromQuery, queryFromParams, requestParams } from './list-query';

const CONFIG: ListConfig = {
  defaultSort: { field: 'name', direction: 'asc' },
  sortFields: ['name', 'stock'],
  filters: { search: /^[^]{1,100}$/, unit: /^(PCS|G)$/ },
};
const read = (params: Record<string, string>) => queryFromParams(convertToParamMap(params), CONFIG);

describe('list query and address', () => {
  it('shouldBeTheDefaults_whenTheAddressHasNothing', () => {
    const query = read({});

    expect(query).toEqual({ page: 0, sort: CONFIG.defaultSort, filters: {} });
    expect(paramsFromQuery(query, CONFIG)).toEqual({});
    expect(requestParams(query)).toEqual({ page: '0', sort: 'name,asc' });
  });

  it('shouldKeepPageSortAndFilters_whenTheyAreAllowed', () => {
    const address = { page: '3', sort: 'stock,desc', search: 'ser ', unit: 'G' };
    const query = read(address);

    expect(query.page).toBe(2);
    expect(paramsFromQuery(query, CONFIG)).toEqual(address);
    expect(requestParams(query)).toEqual({
      page: '2',
      sort: 'stock,desc',
      search: 'ser ',
      unit: 'G',
    });
  });

  it.each([
    { page: '0' },
    { page: '-1' },
    { page: 'x' },
    { page: '1.5' },
    { sort: 'cost,asc' },
    { sort: 'name' },
    { sort: 'name,up' },
    { unit: 'KG' },
    { search: '   ' },
    { search: 'a'.repeat(101) },
    { owner: '1' },
  ] as Record<string, string>[])('shouldDrop %o from the address', (params) => {
    expect(read(params)).toEqual(read({}));
  });
});
