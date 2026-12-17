import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'overview' },
  { path: 'login', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  { path: '', canActivate: [authGuard], loadComponent: () => import('./layout/app-shell').then((m) => m.AppShell), children: [
    { path: 'overview', loadComponent: () => import('./pages/overview/overview').then((m) => m.OverviewPage) },
    { path: 'entries', loadComponent: () => import('./pages/entries/entries').then((m) => m.EntriesPage) },
  ] },
  { path: '**', redirectTo: 'overview' },
];
