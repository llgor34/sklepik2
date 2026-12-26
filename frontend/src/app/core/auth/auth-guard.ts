import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { PageData } from './page-data';
import { returnUrlParams, safeReturnUrl } from './return-url';
import { Session } from './session';

export const FORBIDDEN_PATH = 'brak-dostepu';

/** Needs a login and, if the route data names one, a permission. */
export const authGuard: CanActivateChildFn = async (route, state) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.whenKnown();
  if (!session.user()) {
    return router.createUrlTree(['/login'], { queryParams: returnUrlParams(state.url) });
  }
  const { permission } = route.data as Partial<PageData>;
  if (permission && !session.hasPermission(permission)) {
    return new RedirectCommand(router.parseUrl(`/${FORBIDDEN_PATH}`), { skipLocationChange: true });
  }
  return true;
};

export const anonymousOnlyGuard: CanActivateFn = async (route) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.whenKnown();
  return session.user()
    ? router.parseUrl(safeReturnUrl(route.queryParamMap.get('returnUrl')))
    : true;
};
