import { MenuItem } from '@core/layout/menu';

export const CATALOG_MENU: readonly MenuItem[] = [
  {
    group: 'Zarządzanie',
    path: '/produkty',
    label: 'Produkty',
    icon: 'pi pi-box',
    permission: 'CATALOG_MANAGE',
  },
];
