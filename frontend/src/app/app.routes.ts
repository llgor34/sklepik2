import { Routes } from '@angular/router';
import { anonymousOnlyGuard, authGuard, FORBIDDEN_PATH } from '@core/auth/auth-guard';
import { PageData } from '@core/auth/page-data';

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
    loadComponent: () => import('@features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    loadComponent: () => import('@core/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', canActivateChild: [authGuard], children: PAGES },
      {
        path: '**',
        title: 'BreakPoint – Nie znaleziono strony',
        data: { breadcrumb: 'Nie znaleziono strony' } satisfies PageData,
        loadComponent: () => import('@features/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
