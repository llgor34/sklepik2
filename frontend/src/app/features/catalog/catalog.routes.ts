import { ModuleRoutes } from '@core/auth/page-data';
import { unsavedChangesGuard } from '@shared/form/unsaved-changes';

export const CATALOG_ROUTES: ModuleRoutes = [
  {
    path: 'produkty',
    title: 'BreakPoint – Produkty',
    data: { breadcrumb: 'Produkty', permission: 'CATALOG_MANAGE' },
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('@features/catalog/products').then((m) => m.Products),
  },
];
