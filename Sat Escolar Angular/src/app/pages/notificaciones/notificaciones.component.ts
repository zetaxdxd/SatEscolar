import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DestinoNotificacion, destinoNotificacion } from '../../core/rutas-notificacion';

interface Notificacion {
  id: number;
  tipo?: string;
  titulo?: string;
  mensaje?: string;
  leida?: boolean;
  created_at?: string;
  incidencia_id?: number | null;
  estudiante_id?: number | null;
}

@Component({
  selector: 'app-notificaciones',
  templateUrl: './notificaciones.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificacionesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly notificaciones = signal<Notificacion[]>([]);
  readonly noLeidas = signal(0);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly showAll = signal(false);
  readonly visibleCount = signal(5);

  readonly visibles = computed(() => this.notificaciones().slice(0, this.visibleCount()));
  readonly restantes = computed(() =>
    Math.max(0, this.notificaciones().length - this.visibles().length),
  );

  ngOnInit(): void {
    void this.cargar();
  }

  toggleFiltro(): void {
    this.showAll.update((value) => !value);
    this.visibleCount.set(5);
    void this.cargar();
  }

  verMas(): void {
    this.visibleCount.update((value) => value + 5);
  }

  async marcarLeida(id: number): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      await this.api.put(`/postgres/notificaciones/${id}/leida`, {});
      await this.cargar();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  destino(notificacion: Notificacion): DestinoNotificacion | null {
    return destinoNotificacion(this.auth.role(), notificacion);
  }

  async abrir(notificacion: Notificacion): Promise<void> {
    const destino = this.destino(notificacion);
    if (!destino) return;
    if (!notificacion.leida) {
      this.api.put(`/postgres/notificaciones/${notificacion.id}/leida`, {}).catch(() => null);
    }
    await this.router.navigate([destino.ruta], { queryParams: destino.queryParams ?? {} });
  }

  async marcarTodas(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      await this.api.put('/postgres/notificaciones/leidas', {});
      await this.cargar();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  tipoEtiqueta(tipo?: string): string {
    const etiquetas: Record<string, string> = {
      caso: 'Caso',
      alerta: 'Alerta',
      derivacion: 'Derivación',
      rendimiento: 'Rendimiento',
      cuestionario: 'Cuestionario',
      asignacion: 'Asignación',
      cuenta_creada: 'Cuenta',
      caso_asignado: 'Asignación',
      caso_derivado: 'Derivación',
      caso_cerrado: 'Cierre',
      caso_accion: 'Seguimiento',
      derivacion_externa: 'Derivación externa',
      alerta_riesgo: 'Alerta',
      incidencia: 'Incidencia',
      incidencia_derivada: 'Incidencia derivada',
      alerta_docente: 'Alerta docente',
      alerta_protocolo: 'Protocolo',
    };
    const clave = tipo?.trim();
    if (!clave) return 'Aviso';
    return (
      etiquetas[clave] ??
      clave
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (letra) => letra.toUpperCase())
    );
  }

  fecha(valor?: string): string {
    if (!valor) return '';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }

  private async cargar(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const query = new URLSearchParams({ limite: '100' });
      if (!this.showAll()) query.set('soloNoLeidas', 'true');
      const [notificaciones, resumen] = await Promise.all([
        this.api.get<Notificacion[]>(`/postgres/notificaciones?${query.toString()}`),
        this.api
          .get<{ no_leidas?: number }>('/postgres/notificaciones/resumen')
          .catch(() => ({ no_leidas: 0 })),
      ]);
      this.notificaciones.set(Array.isArray(notificaciones) ? notificaciones : []);
      this.noLeidas.set(Number(resumen.no_leidas) || 0);
    } catch (error) {
      this.notificaciones.set([]);
      this.error.set(this.mensajeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudieron cargar las notificaciones.';
  }
}
