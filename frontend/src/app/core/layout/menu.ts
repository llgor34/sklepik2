import { InjectionToken } from '@angular/core';
import { Permission } from '@core/auth/auth-models';
import { ANALYTICS_MENU } from '@features/analytics/analytics.menu';
import { CATALOG_MENU } from '@features/catalog/catalog.menu';
import { ORDERS_MENU } from '@features/orders/orders.menu';
import { SALES_MENU } from '@features/sales/sales.menu';

/** The sidebar's groups, in the order they are shown. */
export const MENU_GROUPS = ['Sklep', 'Zarządzanie'] as const;

export interface MenuItem {
  readonly group: (typeof MENU_GROUPS)[number];
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly permission?: Permission;
}

/**
 * Only pages that exist; a module adds its entries in its `<module>.menu.ts`. A token, so that
 * tests can list their own.
 */
export const MENU = new InjectionToken<readonly MenuItem[]>('MENU', {
  providedIn: 'root',
  factory: () => [
    { group: 'Sklep', path: '/', label: 'Start', icon: 'pi pi-home' },
    ...SALES_MENU,
    ...ORDERS_MENU,
    ...CATALOG_MENU,
    ...ANALYTICS_MENU,
  ],
});
