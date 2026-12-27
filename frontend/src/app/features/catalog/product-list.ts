import { Column, FilterControl } from '@shared/list/columns';
import { ListConfig } from '@shared/list/list-query';
import { formatMoney } from '@shared/money/money';
import { formatQuantity } from '@shared/quantity/quantity';
import { Category, Product } from './product-api';
import { costBase, UNIT_OPTIONS } from './product-labels';

/** Sort fields and filters are those the backend allows for products. */
export const PRODUCT_LIST: ListConfig = {
  defaultSort: { field: 'name', direction: 'asc' },
  sortFields: ['name', 'code', 'category', 'price', 'stock'],
  filters: {
    search: /^[^]{1,100}$/,
    categoryId: /^\d{1,18}$/,
    unit: /^(PCS|G|ML)$/,
    active: /^(true|false)$/,
  },
};

export const PRODUCT_COLUMNS: readonly Column<Product>[] = [
  { header: 'Nazwa', sort: 'name', text: (p) => p.name },
  { header: 'Kod', sort: 'code', text: (p) => p.code },
  { header: 'Kategoria', sort: 'category', text: (p) => p.category.name },
  {
    header: 'Cena',
    sort: 'price',
    number: true,
    text: (p) => (p.price === null ? 'tylko składnik' : formatMoney(p.price)),
  },
  {
    header: 'Koszt',
    number: true,
    text: (p) => `${formatMoney(p.cost)}${p.unit === 'PCS' ? '' : ` ${costBase(p.unit)}`}`,
  },
  {
    header: 'Stan',
    sort: 'stock',
    number: true,
    text: (p) => formatQuantity(p.stock, p.unit),
  },
  {
    header: 'Status',
    text: (p) => (p.active ? 'Aktywny' : 'Nieaktywny'),
    mark: (p) =>
      p.active
        ? { icon: 'pi pi-check-circle', tone: 'success' }
        : { icon: 'pi pi-ban', tone: 'muted' },
  },
];

export function productFilters(categories: readonly Category[]): FilterControl[] {
  return [
    { name: 'search', label: 'Szukaj po nazwie lub kodzie', kind: 'search' },
    {
      name: 'categoryId',
      label: 'Kategoria',
      kind: 'select',
      options: categories.map((c) => ({ value: String(c.id), label: c.name })),
    },
    { name: 'unit', label: 'Jednostka', kind: 'select', options: UNIT_OPTIONS },
    {
      name: 'active',
      label: 'Status',
      kind: 'select',
      options: [
        { value: 'true', label: 'Aktywne' },
        { value: 'false', label: 'Nieaktywne' },
      ],
    },
  ];
}
