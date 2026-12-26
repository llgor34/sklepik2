import { InjectionToken } from '@angular/core';
import { Permission } from '@core/auth/auth-models';

/** The sidebar's groups, in the order they are shown. */
export const MENU_GROUPS = ['Sklep', 'Zarządzanie'] as const;

export interface MenuItem {
  readonly group: (typeof MENU_GROUPS)[number];
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly permission?: Permission;
}

/** Only pages that exist. A token, so that tests can list entries with a permission. */
export const MENU = new InjectionToken<readonly MenuItem[]>('MENU', {
  providedIn: 'root',
  factory: () => [{ group: 'Sklep', path: '/', label: 'Start', icon: 'pi pi-home' }],
});
