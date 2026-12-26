import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'BreakPoint – Start',
    loadComponent: () => import('@features/home/home').then((m) => m.Home),
  },
  {
    path: '**',
    title: 'BreakPoint – Nie znaleziono strony',
    loadComponent: () => import('@features/not-found/not-found').then((m) => m.NotFound),
  },
];
