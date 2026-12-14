import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { MENU, MenuItem } from '../../core/menu.config';
import { ContextPanelComponent } from '../context-panel/context-panel.component';

interface ShellMenuItem extends MenuItem {
  safeIcon: SafeHtml;
}

interface TopbarLink {
  label: string;
  route?: string;
  logout?: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, ContextPanelComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
})
export class ShellComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  readonly user = this.auth.user;
  readonly roleLabel = computed(() => this.auth.roleLabel());
  readonly noLeidas = signal(0);
  readonly title = signal('SAT Escolar');
  readonly subtitle = signal('Sistema de Alerta Temprana');
  readonly darkTopbar = signal(false);
  readonly topbarLinks = signal<TopbarLink[]>([]);
  readonly currentUrl = signal(this.router.url);
  readonly menuItems = computed<ShellMenuItem[]>(() => {
    const role = this.auth.role();
    if (!role) return [];
    const tutor = Boolean(this.auth.user()?.esTutor);
    return MENU[role]
      .filter((item) => !item.tutorOnly || tutor)
      .map((item) => ({
        ...item,
        safeIcon: this.sanitizer.bypassSecurityTrustHtml(
          `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>`,
        ),
      }));
  });
  private navSub?: Subscription;
  private notifTimer?: ReturnType<typeof setInterval>;
  private scrollEl?: HTMLElement;
  private readonly scrollHandler = () => {
    if (!this.scrollEl) return;
    try {
      sessionStorage.setItem('sat_sidebar_scroll', String(this.scrollEl.scrollTop));
    } catch {
      // sessionStorage puede no estar disponible.
    }
  };

  ngOnInit(): void {
    this.updateTitle(this.router.url);
    void this.cargarNoLeidas();
    this.notifTimer = setInterval(() => void this.cargarNoLeidas(), 60_000);
    this.navSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.updateTitle(event.urlAfterRedirects);
        this.closeSidebar();
        void this.cargarNoLeidas();
      });
  }

  ngAfterViewInit(): void {
    this.scrollEl = document.querySelector<HTMLElement>('.sat-sidebar-nav') ?? undefined;
    if (!this.scrollEl) return;
    this.scrollEl.addEventListener('scroll', this.scrollHandler, { passive: true });
    try {
      const saved = sessionStorage.getItem('sat_sidebar_scroll');
      if (saved !== null) {
        const top = Number(saved);
        if (Number.isFinite(top)) this.scrollEl.scrollTop = Math.max(0, top);
      }
    } catch {
      // sessionStorage puede no estar disponible.
    }
  }

  ngOnDestroy(): void {
    document.body.classList.remove('sat-sidebar-open');
    this.navSub?.unsubscribe();
    if (this.notifTimer) clearInterval(this.notifTimer);
    this.scrollEl?.removeEventListener('scroll', this.scrollHandler);
  }

  isActive(item: MenuItem): boolean {
    return this.currentUrl().split('?')[0] === item.route;
  }

  toggleSidebar(): void {
    document.body.classList.toggle('sat-sidebar-open');
  }

  closeSidebar(): void {
    document.body.classList.remove('sat-sidebar-open');
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  private async cargarNoLeidas(): Promise<void> {
    try {
      const resumen = await this.api.get<{ no_leidas?: number }>(
        '/postgres/notificaciones/resumen',
      );
      this.noLeidas.set(Number(resumen.no_leidas) || 0);
    } catch {
      this.noLeidas.set(0);
    }
  }

  private updateTitle(url: string): void {
    const clean = url.split('?')[0];
    const home = this.auth.homePath();
    const shared: Record<string, { title: string; links: TopbarLink[] }> = {
      '/app/casos': {
        title: 'Casos y derivaciones · SAT Escolar',
        links: [
          { label: 'Panel psicología', route: '/app/psicologo/ps-inicio' },
          { label: 'Panel dirección', route: '/app/director/dir-inicio' },
          { label: 'Notificaciones', route: '/app/notificaciones' },
          { label: 'Panel institucional', route: '/app/panel' },
          { label: 'Cerrar sesión', logout: true },
        ],
      },
      '/app/panel': {
        title: 'Panel institucional · SAT Escolar',
        links: [
          { label: 'Casos y derivaciones', route: '/app/casos' },
          { label: 'Notificaciones', route: '/app/notificaciones' },
          { label: 'Panel dirección', route: '/app/director/dir-inicio' },
          { label: 'Panel psicología', route: '/app/psicologo/ps-inicio' },
          { label: 'Cerrar sesión', logout: true },
        ],
      },
      '/app/notificaciones': {
        title: 'Notificaciones · SAT Escolar',
        links: [
          { label: 'Volver al panel', route: home },
          { label: 'Cerrar sesión', logout: true },
        ],
      },
    };
    if (shared[clean]) {
      this.title.set(shared[clean].title);
      this.subtitle.set('');
      this.darkTopbar.set(true);
      this.topbarLinks.set(shared[clean].links);
      return;
    }

    this.darkTopbar.set(false);
    this.topbarLinks.set([]);

    const [, , role, section] = clean.split('/');
    const titles: Record<string, Record<string, string>> = {
      director: {
        'dir-inicio': 'Inicio',
        'dir-docentes': 'Docentes',
        'dir-psicologos': 'Psicólogos',
        'dir-estudiantes': 'Estudiantes',
        'dir-auditoria': 'Auditoría',
        incidencia: 'Registrar incidencia',
      },
      psicologo: {
        'ps-inicio': 'Inicio',
        'ps-respuestas': 'Respuestas',
        'ps-formularios': 'Formularios',
        'ps-tests-validados': 'Tests Validados',
        'ps-alertas': 'Alertas de riesgo',
        'ps-chat': 'Chat anónimo',
        'ps-seguimiento': 'Seguimiento',
        'ps-predicciones': 'Predicciones IA',
        'ps-derivaciones': 'Derivaciones',
        'ps-expediente': 'Expediente',
        'ps-documentacion': 'Documentación',
        'ps-incidencias': 'Incidencias',
      },
      docente: {
        'doc-salones': 'Inicio',
        'doc-notas': 'Notas',
        'doc-cuestionarios': 'Cuestionarios',
        'doc-evidencias': 'Evidencias',
        'doc-tutoria': 'Registrar estudiante',
        'doc-asistencias': 'Asistencias',
        incidencia: 'Registrar incidencia',
      },
      estudiante: {
        'est-inicio': 'Inicio',
        'est-cuestionarios': 'Cuestionarios',
        'est-chat': 'Chat anónimo',
        'est-perfil': 'Mi perfil',
        reporte: 'Reporte anónimo',
        ficha: 'Ficha Diagnóstica',
      },
    };
    const subtitles: Record<string, string> = {
      director: 'Panel de Dirección',
      psicologo: 'Panel Psicopedagógico',
      docente: 'Portal Docente',
      estudiante: 'Portal del Estudiante',
    };

    this.title.set(titles[role]?.[section] ?? 'SAT Escolar');
    this.subtitle.set(subtitles[role] ?? 'Sistema de Alerta Temprana');
  }
}
