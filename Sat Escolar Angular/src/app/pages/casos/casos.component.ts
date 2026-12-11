import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface Caso {
  id: number;
  codigo?: string;
  descripcion?: string;
  estado_flujo?: string;
  nivel_prioridad?: string;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  plazo_atencion?: string;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  seccion?: string;
  nivel?: string;
  grado?: string;
  letra?: string;
  origen?: string;
  psicologo_id?: number | null;
  psicologo_nombres?: string | null;
  psicologo_apellidos?: string | null;
  total_acciones?: number;
  total_derivaciones?: number;
  vencido?: boolean;
}

interface CasoResumen {
  abiertos?: number;
  nuevos?: number;
  en_atencion?: number;
  vencidos?: number;
  asignados?: number;
  derivados?: number;
  cerrados?: number;
}

interface CasoLista {
  casos?: Caso[];
  total?: number;
  pagina?: number;
  paginas?: number;
}

interface Psicologo {
  id: number;
  nombres?: string;
  apellidos?: string;
  carga?: number;
}

interface Accion {
  id: number;
  tipo_intervencion?: string;
  descripcion?: string;
  acuerdos?: string;
  fecha_intervencion?: string;
  psicologo_nombres?: string;
  psicologo_apellidos?: string;
  creador_nombres?: string;
  creador_apellidos?: string;
}

interface Derivacion {
  id: number;
  destino?: string;
  estado?: string;
  motivo?: string;
  fecha_derivacion?: string;
  institucion?: string;
}

interface Archivo {
  id: number;
  nombre_archivo?: string;
}

interface Incidencia {
  categoria_protocolo?: string;
  gravedad?: string;
  fecha_incidencia?: string;
  requiere_denuncia?: boolean;
}

interface CasoDetalle {
  caso: Caso;
  incidencia?: Incidencia | null;
  archivos?: Archivo[];
  acciones?: Accion[];
  derivaciones?: Derivacion[];
  resumen?: boolean;
}

interface StatCard {
  label: string;
  value: number;
  color: string;
}

@Component({
  selector: 'app-casos',
  imports: [FormsModule],
  templateUrl: './casos.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasosComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly isDirector = computed(() => this.auth.role() === 'director');
  readonly casos = signal<Caso[]>([]);
  readonly resumen = signal<CasoResumen | null>(null);
  readonly psicologos = signal<Psicologo[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly detalle = signal<CasoDetalle | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal('');
  readonly view = signal<'lista' | 'detalle'>('lista');

  readonly stats = computed<StatCard[]>(() => {
    const resumen = this.resumen();
    return [
      { label: 'Abiertos', value: Number(resumen?.abiertos) || 0, color: 'azul' },
      { label: 'Nuevos', value: Number(resumen?.nuevos) || 0, color: 'morado' },
      { label: 'En atención', value: Number(resumen?.en_atencion) || 0, color: 'verde' },
      { label: 'Vencidos', value: Number(resumen?.vencidos) || 0, color: 'rojo' },
    ];
  });

  readonly restantes = computed(() => Math.max(0, this.total() - this.casos().length));

  filtroBusqueda = '';
  filtroEstado = '';
  filtroPrioridad = '';

  psicologoSeleccionado: number | null = null;
  casoEstado = '';
  accionTipo = '';
  accionFecha = '';
  accionDescripcion = '';
  accionAcuerdos = '';
  derivDestino = 'psicologo';
  derivTipo = 'interna';
  derivMotivo = '';
  derivInstitucion = '';
  derivContacto = '';
  derivReferencia = '';

  ngOnInit(): void {
    void this.cargar(true);
    void this.cargarPsicologos();
  }

  get derivEsExterna(): boolean {
    return this.derivDestino === 'externa' || this.derivTipo === 'externa';
  }

  async cargar(reset = true): Promise<void> {
    if (reset) {
      this.page.set(1);
      this.casos.set([]);
      this.loading.set(true);
    }
    this.error.set('');
    try {
      const query = new URLSearchParams({
        page: String(this.page()),
        limit: '5',
      });
      if (this.filtroEstado) query.set('estado', this.filtroEstado);
      if (this.filtroPrioridad) query.set('prioridad', this.filtroPrioridad);
      const busqueda = this.filtroBusqueda.trim();
      if (busqueda) query.set('q', busqueda);

      const [data, resumen] = await Promise.all([
        this.api.get<CasoLista>(`/postgres/casos?${query.toString()}`),
        reset
          ? this.api.get<CasoResumen>('/postgres/casos/resumen').catch(() => ({}))
          : Promise.resolve(null),
      ]);
      const nuevos = Array.isArray(data.casos) ? data.casos : [];
      this.casos.update((actuales) => (reset ? nuevos : [...actuales, ...nuevos]));
      this.total.set(Number(data.total) || this.casos().length);
      if (resumen) this.resumen.set(resumen);
    } catch (error) {
      if (reset) this.casos.set([]);
      this.error.set(this.mensajeError(error));
    } finally {
      this.loading.set(false);
      this.loadingMore.set(false);
    }
  }

  async cargarMas(): Promise<void> {
    if (this.loadingMore() || this.casos().length >= this.total()) return;
    this.loadingMore.set(true);
    this.page.update((value) => value + 1);
    await this.cargar(false);
  }

  async abrirCaso(id: number): Promise<void> {
    this.view.set('detalle');
    this.detalle.set(null);
    this.detailError.set('');
    this.actionError.set('');
    this.detailLoading.set(true);
    try {
      const data = await this.api.get<CasoDetalle>(`/postgres/casos/${id}`);
      this.detalle.set(data);
      this.prepararDetalle(data);
    } catch (error) {
      this.detailError.set(this.mensajeError(error));
    } finally {
      this.detailLoading.set(false);
    }
  }

  volver(): void {
    this.view.set('lista');
    this.detalle.set(null);
    this.detailError.set('');
    this.actionError.set('');
    void this.cargar(true);
  }

  async asignar(): Promise<void> {
    const data = this.detalle();
    if (!data || !this.psicologoSeleccionado) {
      this.actionError.set('Selecciona un psicólogo.');
      return;
    }
    await this.ejecutarAccion(
      () =>
        this.api.post(`/postgres/casos/${data.caso.id}/asignar`, {
          psicologoId: Number(this.psicologoSeleccionado),
        }),
      data.caso.id,
    );
  }

  async cambiarEstado(): Promise<void> {
    const data = this.detalle();
    if (!data) return;
    let motivo: string | null = null;
    if (this.casoEstado === 'cerrado') {
      motivo = window.prompt('Motivo de cierre:') ?? '';
    }
    await this.ejecutarAccion(
      () =>
        this.api.put(`/postgres/casos/${data.caso.id}/estado`, {
          estado: this.casoEstado,
          motivo,
        }),
      data.caso.id,
    );
  }

  async registrarAccion(): Promise<void> {
    const data = this.detalle();
    if (!data) return;
    if (!this.accionDescripcion.trim()) {
      this.actionError.set('Describe la acción realizada.');
      return;
    }
    await this.ejecutarAccion(
      () =>
        this.api.post(`/postgres/casos/${data.caso.id}/acciones`, {
          tipoIntervencion: this.accionTipo.trim() || 'Seguimiento',
          descripcion: this.accionDescripcion.trim(),
          acuerdos: this.accionAcuerdos.trim() || null,
          proximaFecha: this.accionFecha || null,
        }),
      data.caso.id,
    );
  }

  async derivar(): Promise<void> {
    const data = this.detalle();
    if (!data) return;
    if (!this.derivMotivo.trim()) {
      this.actionError.set('Ingresa el motivo de la derivación.');
      return;
    }
    await this.ejecutarAccion(
      () =>
        this.api.post(`/postgres/casos/${data.caso.id}/derivaciones`, {
          destino: this.derivDestino,
          tipo: this.derivTipo,
          motivo: this.derivMotivo.trim(),
          institucion: this.derivInstitucion.trim() || null,
          contacto: this.derivContacto.trim() || null,
          referencia: this.derivReferencia.trim() || null,
        }),
      data.caso.id,
    );
  }

  estadoLabel(estado?: string): string {
    const etiquetas: Record<string, string> = {
      nuevo: 'Nuevo',
      asignado: 'Asignado',
      en_atencion: 'En atención',
      derivado: 'Derivado',
      cerrado: 'Cerrado',
    };
    return etiquetas[estado ?? ''] ?? estado ?? '—';
  }

  estadoClase(estado?: string): string {
    const clases: Record<string, string> = {
      nuevo: 'nuevo',
      asignado: 'asignado',
      en_atencion: 'atencion',
      derivado: 'derivado',
      cerrado: 'cerrado',
    };
    return clases[estado ?? ''] ?? 'nuevo';
  }

  prioridadLabel(prioridad?: string): string {
    const etiquetas: Record<string, string> = {
      baja: 'Baja',
      media: 'Media',
      alta: 'Alta',
      critica: 'Crítica',
    };
    return etiquetas[prioridad ?? ''] ?? prioridad ?? '—';
  }

  nombreCompleto(caso: Caso): string {
    return `${caso.apellidos ?? ''}, ${caso.nombres ?? ''}`.replace(/^,\s*/, '');
  }

  psicologoCaso(caso: Caso): string {
    return `${caso.psicologo_nombres ?? ''} ${caso.psicologo_apellidos ?? ''}`.trim();
  }

  autorAccion(accion: Accion): string {
    return (
      `${accion.psicologo_nombres ?? ''} ${accion.psicologo_apellidos ?? ''}`.trim() ||
      `${accion.creador_nombres ?? ''} ${accion.creador_apellidos ?? ''}`.trim() ||
      'Psicología'
    );
  }

  destinoLabel(destino?: string): string {
    const etiquetas: Record<string, string> = {
      psicologo: 'Psicología',
      tutor: 'Tutoría',
      direccion: 'Dirección',
      externa: 'Institución externa',
    };
    return etiquetas[destino ?? ''] ?? destino ?? '—';
  }

  fecha(valor?: string): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }

  private async ejecutarAccion(accion: () => Promise<unknown>, casoId: number): Promise<void> {
    if (this.saving()) return;
    this.actionError.set('');
    this.saving.set(true);
    try {
      await accion();
      await this.abrirCaso(casoId);
    } catch (error) {
      this.actionError.set(this.mensajeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  private async cargarPsicologos(): Promise<void> {
    try {
      const psicologos = await this.api.get<Psicologo[]>('/postgres/colegio/psicologos');
      this.psicologos.set(Array.isArray(psicologos) ? psicologos : []);
    } catch {
      this.psicologos.set([]);
    }
  }

  private prepararDetalle(data: CasoDetalle): void {
    this.psicologoSeleccionado = data.caso.psicologo_id ? Number(data.caso.psicologo_id) : null;
    this.casoEstado = data.caso.estado_flujo ?? 'nuevo';
    this.accionTipo = '';
    this.accionFecha = '';
    this.accionDescripcion = '';
    this.accionAcuerdos = '';
    this.derivDestino = 'psicologo';
    this.derivTipo = 'interna';
    this.derivMotivo = '';
    this.derivInstitucion = '';
    this.derivContacto = '';
    this.derivReferencia = '';
  }

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudo completar la solicitud.';
  }
}
