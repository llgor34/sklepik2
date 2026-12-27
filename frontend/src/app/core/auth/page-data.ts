import { Route } from '@angular/router';
import { Permission } from './auth-models';

/** Route data of a page shown inside the application frame. */
export interface PageData {
  readonly breadcrumb: string;
  /** Without it, every logged-in user may open the page. */
  readonly permission?: Permission;
}

/**
 * A page of a module (`<module>.routes.ts`). It has to say who may open it: a permission, or `null`
 * for every logged-in user. `app.routes.spec.ts` checks that no page leaves it out.
 */
export interface ModuleRoute extends Route {
  readonly data: PageData | (Omit<PageData, 'permission'> & { readonly permission: null });
}

export type ModuleRoutes = ModuleRoute[];
