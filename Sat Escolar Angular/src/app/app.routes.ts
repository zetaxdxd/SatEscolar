import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth.guard';
import { ShellComponent } from './layout/shell/shell.component';
import { LegacyFrameComponent } from './pages/legacy-frame/legacy-frame.component';
import { LoginComponent } from './pages/login/login.component';
import { RedirectHomeComponent } from './pages/redirect-home/redirect-home.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: 'app',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'director/:section',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { role: 'director', page: 'director' },
      },
      {
        path: 'psicologo/:section',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { role: 'psicologo', page: 'psicologa' },
      },
      {
        path: 'docente/:section',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { role: 'docente', page: 'docente' },
      },
      {
        path: 'estudiante/:section',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { role: 'estudiante', page: 'estudiante' },
      },
      {
        path: 'casos',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { roles: ['director', 'psicologo'], page: 'casos' },
      },
      {
        path: 'panel',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { roles: ['director', 'psicologo'], page: 'panel-institucional' },
      },
      {
        path: 'notificaciones',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
        data: { page: 'notificaciones' },
      },
      {
        path: 'legacy/:page',
        component: LegacyFrameComponent,
        canActivate: [roleGuard],
      },
      { path: '', component: RedirectHomeComponent },
      { path: '**', component: RedirectHomeComponent },
    ],
  },
  { path: '', pathMatch: 'full', component: RedirectHomeComponent },
  { path: '**', component: RedirectHomeComponent },
];
