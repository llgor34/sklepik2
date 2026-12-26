import { Routes } from '@angular/router';
import { anonymousOnlyGuard, authGuard, FORBIDDEN_PATH } from '@core/auth/auth-guard';
import { PageData } from '@core/auth/page-data';
import { Login } from '@features/login/login';

/** Every page listed here needs a login; add new pages here. */
const PAGES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'BreakPoint – Start',
    data: { breadcrumb: 'Start' } satisfies PageData,
    loadComponent: () => import('@features/home/home').then((m) => m.Home),
  },
  {
    path: FORBIDDEN_PATH,
    title: 'BreakPoint – Brak dostępu',
    data: { breadcrumb: 'Brak dostępu' } satisfies PageData,
    loadComponent: () => import('@features/forbidden/forbidden').then((m) => m.Forbidden),
  },
];

export const routes: Routes = [
  {
    path: 'login',
    title: 'BreakPoint – Logowanie',
    canActivate: [anonymousOnlyGuard],
    // In the first bundle: logout must reach it even when no more files can be loaded.
    component: Login,
  },
  {
    path: '',
    loadComponent: () => import('@core/layout/shell').then((m) => m.Shell),
    children: [
      // `needsLogin` makes the frame hide such a page as soon as there is no user.
      { path: '', canActivateChild: [authGuard], data: { needsLogin: true }, children: PAGES },
      {
        path: '**',
        title: 'BreakPoint – Nie znaleziono strony',
        data: { breadcrumb: 'Nie znaleziono strony' } satisfies PageData,
        loadComponent: () => import('@features/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
