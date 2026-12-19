import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface Sesion {
  id?: number | string;
  nombre?: string;
  nivel?: string;
  grado?: string;
  letra?: string;
  dia_tutoria?: number;
  dia_nombre?: string;
  tutor_nombres?: string;
  tutor_apellidos?: string;
  total_estudiantes?: number;
}

interface CitaHoy {
  id?: number;
  estudiante_id?: number;
  tipo_intervencion?: string;
  nombres?: string;
  apellidos?: string;
  grado?: string;
  letra?: string;
  nivel?: string;
}

interface SesionesHoyApi {
  dia?: string;
  fecha?: string;
  citas?: CitaHoy[];
  sesiones?: Sesion[];
  proximo_dia?: string | null;
  proximas_sesiones?: Sesion[];
}

interface Alerta {
  id?: number | string;
  estudiante_id?: number | string;
  nivel_riesgo?: string;
  nivel?: string;
  descripcion?: string;
  mensaje?: string;
  categoria_protocolo?: string;
  motivos?: string | string[];
  tipo?: string;
  nombres?: string;
  apellidos?: string;
  estudiante_nombre?: string;
}

interface Notificacion {
  id?: number | string;
  titulo?: string;
  mensaje?: string;
  leida?: boolean;
}

@Component({
  selector: 'app-context-panel',
  templateUrl: './context-panel.component.html',
  styleUrl: './context-panel.component.css',
})
export class ContextPanelComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly canSeeAlerts = computed(() => {
    const role = this.auth.role();
    return role === 'director' || role === 'psicologo';
  });

  // En el inicio del psicólogo las notificaciones ya se muestran al centro.
  readonly mostrarComunicados = computed(() => this.auth.role() !== 'psicologo');

  readonly sesiones = signal<Sesion[]>([]);
  readonly citas = signal<CitaHoy[]>([]);
  readonly proximasSesiones = signal<Sesion[]>([]);
  readonly proximoDia = signal('');
  readonly diaActual = signal('');
  readonly alertas = signal<Alerta[]>([]);
  readonly notificaciones = signal<Notificacion[]>([]);
  readonly loadingSesiones = signal(true);
  readonly loadingAlertas = signal(true);
  readonly loadingNotificaciones = signal(true);
  readonly showAllSesiones = signal(false);
  readonly showAllAlertas = signal(false);
  readonly showAllNotificaciones = signal(false);

  readonly sesionesVisibles = computed(() => {
    const fuente = this.sesiones().length ? this.sesiones() : this.proximasSesiones();
    return this.limit(fuente, this.showAllSesiones());
  });
  readonly totalSesiones = computed(() =>
    Math.max(this.sesiones().length, this.proximasSesiones().length),
  );
  readonly alertasVisibles = computed(() => this.limit(this.alertas(), this.showAllAlertas()));
  readonly notificacionesVisibles = computed(() =>
    this.limit(this.notificaciones(), this.showAllNotificaciones()),
  );

  async ngOnInit(): Promise<void> {
    const alertasRequest = this.canSeeAlerts()
      ? this.api.get<{ alertas?: Alerta[] }>('/postgres/alertas?estado=pendiente&limit=100').catch(() => null)
      : Promise.resolve(null);
    const [sesiones, alertas, notificaciones] = await Promise.all([
      this.api.get<SesionesHoyApi>('/postgres/psicologia/sesiones-hoy').catch(() => null),
      alertasRequest,
      this.mostrarComunicados()
        ? this.api.get<Notificacion[]>('/postgres/notificaciones?limite=100&nivel=Secundaria').catch(() => null)
        : Promise.resolve(null),
    ]);

    this.sesiones.set((sesiones?.sesiones ?? []).filter((item) => this.esSecundaria(item)));
    this.proximasSesiones.set(
      (sesiones?.proximas_sesiones ?? []).filter((item) => this.esSecundaria(item)),
    );
    this.citas.set((sesiones?.citas ?? []).filter((item) => this.esSecundaria(item)));
    this.proximoDia.set(sesiones?.proximo_dia ?? '');
    this.diaActual.set(sesiones?.dia ?? '');
    this.alertas.set((alertas?.alertas ?? []).filter((item) => this.esSecundaria(item)));
    this.notificaciones.set(Array.isArray(notificaciones) ? notificaciones : []);
    this.loadingSesiones.set(false);
    this.loadingAlertas.set(false);
    this.loadingNotificaciones.set(false);
  }

  toggleSesiones(): void {
    this.showAllSesiones.update((value) => !value);
  }

  toggleAlertas(): void {
    this.showAllAlertas.update((value) => !value);
  }

  toggleNotificaciones(): void {
    this.showAllNotificaciones.update((value) => !value);
  }

  nombreSesion(sesion: Sesion): string {
    return sesion.nombre || `${sesion.grado ?? ''} ${sesion.letra ?? ''}`.trim() || 'Sección';
  }

  // ── Navegación desde el panel lateral (según el rol) ──────────────────
  abrirSesion(sesion: Sesion): void {
    const role = this.auth.role();
    if (role === 'psicologo') {
      this.ir('/app/psicologo/ps-expediente', { seccion: sesion.id });
    } else if (role === 'director') {
      this.ir('/app/director/dir-estudiantes');
    } else if (role === 'docente') {
      this.ir('/app/docente/doc-salones');
    }
  }

  abrirCita(cita: CitaHoy): void {
    this.ir('/app/psicologo/ps-seguimiento', { estudiante: cita.estudiante_id });
  }

  abrirAlerta(alerta: Alerta): void {
    // Estas alertas nacen de incidencias (protocolo): su id es el de la incidencia.
    if (this.auth.role() === 'psicologo') {
      this.ir('/app/psicologo/ps-incidencias', { ambito: 'todas', incidencia: alerta.id });
    } else {
      this.ir('/app/casos');
    }
  }

  abrirComunicado(notificacion: Notificacion): void {
    if (notificacion.id && !notificacion.leida) {
      notificacion.leida = true;
      this.notificaciones.update((lista) => [...lista]);
      this.api.put(`/postgres/notificaciones/${notificacion.id}/leida`, {}).catch(() => null);
    }
    this.ir('/app/notificaciones');
  }

  readonly sesionesClicables = computed(() => {
    const role = this.auth.role();
    return role === 'psicologo' || role === 'director' || role === 'docente';
  });

  private ir(ruta: string, queryParams: Record<string, string | number | null | undefined> = {}): void {
    const limpios: Record<string, string | number> = {};
    for (const [clave, valor] of Object.entries(queryParams)) {
      if (valor !== null && valor !== undefined && valor !== '') limpios[clave] = valor;
    }
    void this.router.navigate([ruta], { queryParams: limpios });
  }

  nombreCita(cita: CitaHoy): string {
    return `${cita.nombres ?? ''} ${cita.apellidos ?? ''}`.trim() || 'Estudiante';
  }

  tutorSesion(sesion: Sesion): string {
    return `${sesion.tutor_nombres ?? ''} ${sesion.tutor_apellidos ?? ''}`.trim();
  }

  nombreAlerta(alerta: Alerta): string {
    return (
      `${alerta.nombres ?? ''} ${alerta.apellidos ?? ''}`.trim() ||
      alerta.estudiante_nombre ||
      'Estudiante'
    );
  }

  motivoAlerta(alerta: Alerta): string {
    const motivos = this.parseMotivos(alerta.motivos);
    if (motivos.length) {
      return `${alerta.tipo ? `${alerta.tipo}: ` : ''}${motivos[0]}`;
    }
    return alerta.descripcion || alerta.mensaje || alerta.categoria_protocolo || 'Alerta registrada';
  }

  esAlto(alerta: Alerta): boolean {
    return String(alerta.nivel_riesgo || alerta.nivel || 'Medio').includes('Alto');
  }

  private esSecundaria(item: { nivel?: string }): boolean {
    return item.nivel?.trim().toLowerCase() === 'secundaria';
  }

  private limit<T>(items: T[], showAll: boolean): T[] {
    return showAll ? items : items.slice(0, 5);
  }

  private parseMotivos(value: Alerta['motivos']): string[] {
    if (Array.isArray(value)) return value.map(String);
    if (!value) return [];
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
}
