import { Permission } from '@core/auth/auth-models';

export interface MenuItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly permission?: Permission;
}

/** Only pages that exist. */
export const MENU: readonly MenuItem[] = [{ path: '/', label: 'Start', icon: 'pi pi-home' }];
