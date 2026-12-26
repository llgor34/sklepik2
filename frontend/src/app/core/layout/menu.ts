import { InjectionToken } from '@angular/core';
import { Permission } from '@core/auth/auth-models';

export interface MenuItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly permission?: Permission;
}

/** Only pages that exist. A token, so that tests can list entries with a permission. */
export const MENU = new InjectionToken<readonly MenuItem[]>('MENU', {
  providedIn: 'root',
  factory: () => [{ path: '/', label: 'Start', icon: 'pi pi-home' }],
});
