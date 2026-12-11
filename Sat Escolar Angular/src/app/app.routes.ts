import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth.guard';
import { ShellComponent } from './layout/shell/shell.component';
import { AlertaDocenteComponent } from './pages/alerta-docente/alerta-docente.component';
import { CasosComponent } from './pages/casos/casos.component';
import { DirectorComponent } from './pages/director/director.component';
import { DocenteComponent } from './pages/docente/docente.component';
import { EstudianteComponent } from './pages/estudiante/estudiante.component';
import { LoginComponent } from './pages/login/login.component';
import { NotificacionesComponent } from './pages/notificaciones/notificaciones.component';
import { PanelInstitucionalComponent } from './pages/panel-institucional/panel-institucional.component';
import { PsicologoComponent } from './pages/psicologo/psicologo.component';
import { RedirectHomeComponent } from './pages/redirect-home/redirect-home.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'alerta-docente/:slug', component: AlertaDocenteComponent },
  {
    path: 'app',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'director/:section',
        component: DirectorComponent,
        canActivate: [roleGuard],
        data: { role: 'director' },
      },
      {
        path: 'psicologo/:section',
        component: PsicologoComponent,
        canActivate: [roleGuard],
        data: { role: 'psicologo' },
      },
      {
        path: 'docente/:section',
        component: DocenteComponent,
        canActivate: [roleGuard],
        data: { role: 'docente' },
      },
      {
        path: 'estudiante/:section',
        component: EstudianteComponent,
        canActivate: [roleGuard],
        data: { role: 'estudiante' },
      },
      {
        path: 'casos',
        component: CasosComponent,
        canActivate: [roleGuard],
        data: { roles: ['director', 'psicologo'] },
      },
      {
        path: 'panel',
        component: PanelInstitucionalComponent,
        canActivate: [roleGuard],
        data: { roles: ['director', 'psicologo'] },
      },
      {
        path: 'notificaciones',
        component: NotificacionesComponent,
        canActivate: [roleGuard],
      },
      { path: '', component: RedirectHomeComponent },
      { path: '**', component: RedirectHomeComponent },
    ],
  },
  { path: '', pathMatch: 'full', component: RedirectHomeComponent },
  { path: '**', component: RedirectHomeComponent },
];
