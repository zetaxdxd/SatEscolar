import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface Seccion {
  id: number;
  nombre?: string;
}

interface CasosResumen {
  abiertos?: number;
  nuevos?: number;
  asignados?: number;
  en_atencion?: number;
  derivados?: number;
  cerrados?: number;
  vencidos?: number;
}

interface IncidenciasResumen {
  pendientes?: number;
  derivadas_director?: number;
}

interface RendimientoResumen {
  evaluados?: number;
  en_riesgo?: number;
  promedio_general?: number | string;
}

interface CuestionariosResumen {
  respuestas?: number;
}

interface DerivacionesResumen {
  pendientes?: number;
  externas?: number;
}

interface CategoriaAlerta {
  categoria?: string;
  total?: number;
}

interface DashboardData {
  casos?: CasosResumen;
  incidencias?: IncidenciasResumen;
  categorias?: CategoriaAlerta[];
  derivaciones?: DerivacionesResumen;
  rendimiento?: RendimientoResumen;
  cuestionarios?: CuestionariosResumen;
}

interface Indicadores {
  tasa_casos_100?: number;
  alertas_30d?: number;
}

interface Alerta {
  id: number;
  estudiante_id?: number;
  nombres?: string;
  apellidos?: string;
  seccion?: string;
  categoria_protocolo?: string;
  gravedad?: string;
  estado_revision?: string;
  created_at?: string;
}

interface RendimientoAlerta {
  id: number;
  nombres?: string;
  apellidos?: string;
  seccion?: string;
  promedio?: number | string;
  desaprobadas?: number;
  cursos?: number;
}

interface Cuestionario {
  id: number;
  titulo?: string;
  descripcion?: string;
  tipo?: string;
  obligatorio?: boolean;
  publicado_en?: string;
  total_preguntas?: number;
  total_respuestas?: number;
  total_envios?: number;
  pendientes?: number;
}

interface Colegio {
  id: number;
  nombre?: string;
  slug?: string;
  logo_url?: string;
  estudiantes?: number;
  secciones?: number;
  docentes?: number;
  psicologos?: number;
  casos_abiertos?: number;
  enlace_alerta?: string;
  puede_administrar?: boolean;
}

interface UsuarioColegio {
  id: number;
  username?: string;
  correo?: string;
  rol?: string;
  nombres?: string;
  apellidos?: string;
  activo?: boolean;
  puede_ver_reportes?: boolean;
  puede_gestionar_casos?: boolean;
}

interface ConfiguracionColegio {
  plazos?: {
    alerta_horas?: number;
    caso_horas?: number;
    derivacion_horas?: number;
  };
  publica?: {
    activa?: boolean;
    correo_psicologia?: string;
    correo_direccion?: string;
    telefono_emergencia?: string;
  };
}

interface ConfiguracionResponse {
  configuracion?: ConfiguracionColegio;
}

type PanelTab = 'resumen' | 'alertas' | 'rendimiento' | 'cuestionarios' | 'colegios' | 'usuarios' | 'configuracion';

@Component({
  selector: 'app-panel-institucional',
  imports: [FormsModule, RouterLink],
  templateUrl: './panel-institucional.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelInstitucionalComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly role = computed(() => this.auth.role());
  readonly esDirector = computed(() => this.role() === 'director');
  readonly puedeCrearCuestionario = computed(() => this.role() === 'psicologo');
  readonly puedeCrearColegio = computed(
    () => this.role() === 'director' && Boolean(this.auth.user()?.esAdministradorSistema),
  );

  readonly activeTab = signal<PanelTab>('resumen');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly secciones = signal<Seccion[]>([]);
  readonly dashboard = signal<DashboardData | null>(null);
  readonly indicadores = signal<Indicadores | null>(null);
  readonly alertas = signal<Alerta[]>([]);
  readonly alertasVisibles = signal(5);
  readonly rendimiento = signal<RendimientoAlerta[]>([]);
  readonly cuestionarios = signal<Cuestionario[]>([]);
  readonly colegios = signal<Colegio[]>([]);
  readonly usuarios = signal<UsuarioColegio[]>([]);
  readonly colegioSlug = signal(localStorage.getItem('sat_colegio_admin_slug') ?? '');

  readonly alertasMostradas = computed(() => this.alertas().slice(0, this.alertasVisibles()));
  readonly alertasRestantes = computed(() =>
    Math.max(0, this.alertas().length - this.alertasMostradas().length),
  );
  readonly maxCategoria = computed(() =>
    Math.max(1, ...this.dashboard()?.categorias?.map((item) => Number(item.total) || 0) ?? [0]),
  );
  readonly casos = computed(() => this.dashboard()?.casos ?? {});
  readonly rendimientoResumen = computed(() => this.dashboard()?.rendimiento ?? {});

  anio = '2026';
  seccionId = '';
  cuestionario = {
    titulo: '',
    tipo: 'general',
    descripcion: '',
    anio: '2026',
    nivel: '',
    grado: '',
    seccion: '',
    preguntas: '',
    obligatorio: false,
  };

  colegioNuevo = {
    nombre: '',
    slug: '',
  };

  config = {
    alerta_horas: 24,
    caso_horas: 72,
    derivacion_horas: 72,
    alerta_publica_activa: true,
    correo_psicologia: '',
    correo_direccion: '',
    telefono_emergencia: '',
  };

  private readonly tabsValidas: PanelTab[] = [
    'resumen', 'alertas', 'rendimiento', 'cuestionarios', 'colegios', 'usuarios', 'configuracion',
  ];

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab') as PanelTab | null;
    if (tab && this.tabsValidas.includes(tab)) this.activeTab.set(tab);
    void this.inicializar();
  }

  // Psicología abre la incidencia / el expediente; Dirección va a Casos.
  readonly filasClicables = computed(() => this.role() === 'psicologo' || this.role() === 'director');

  abrirAlerta(alerta: Alerta): void {
    if (this.role() === 'psicologo') {
      void this.router.navigate(['/app/psicologo/ps-incidencias'], {
        queryParams: { ambito: 'todas', incidencia: alerta.id },
      });
    } else {
      void this.router.navigate(['/app/casos']);
    }
  }

  abrirRendimiento(item: RendimientoAlerta): void {
    if (this.role() === 'psicologo') {
      void this.router.navigate(['/app/psicologo/ps-expediente'], { queryParams: { estudiante: item.id } });
    } else {
      void this.router.navigate(['/app/director/dir-estudiantes']);
    }
  }

  async inicializar(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const secciones = await this.pGet<Seccion[]>('/postgres/secciones').catch(() => []);
      this.secciones.set(Array.isArray(secciones) ? secciones : []);
      await this.cargarTodo();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async cargarTodo(): Promise<void> {
    this.error.set('');
    await Promise.all([
      this.cargarDashboard(),
      this.cargarAlertas(),
      this.cargarRendimiento(),
      this.cargarCuestionarios(),
      this.cargarColegios(),
      this.cargarConfiguracion(),
    ]);
    await this.cargarUsuarios();
  }

  aplicar(): void {
    void this.cargarTodo();
  }

  cambiarTab(tab: PanelTab): void {
    this.activeTab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'resumen' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  verMasAlertas(): void {
    this.alertasVisibles.update((value) => value + 5);
  }

  async publicarCuestionario(cuestionario: Cuestionario): Promise<void> {
    if (!window.confirm('¿Publicar y enviar este cuestionario a los estudiantes del alcance seleccionado?')) {
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.pPost<{ enviados?: number }>(
        `/postgres/delta/cuestionarios/${cuestionario.id}/publicar`,
        {},
      );
      this.notice.set(`Cuestionario enviado a ${respuesta.enviados ?? 0} estudiante(s).`);
      await this.cargarCuestionarios();
    });
  }

  async recordarCuestionario(cuestionario: Cuestionario): Promise<void> {
    await this.ejecutar(async () => {
      const respuesta = await this.pPost<{ recordatorios?: number }>(
        `/postgres/delta/cuestionarios/${cuestionario.id}/recordar`,
        {},
      );
      this.notice.set(`Recordatorios enviados: ${respuesta.recordatorios ?? 0}.`);
    });
  }

  async cerrarCuestionario(cuestionario: Cuestionario): Promise<void> {
    if (!window.confirm('¿Cerrar este cuestionario? Los pendientes quedarán cerrados.')) return;
    await this.ejecutar(async () => {
      await this.pPost(`/postgres/delta/cuestionarios/${cuestionario.id}/cerrar`, {});
      this.notice.set('Cuestionario cerrado.');
      await this.cargarCuestionarios();
    });
  }

  async crearCuestionario(): Promise<void> {
    const titulo = this.cuestionario.titulo.trim();
    const texto = this.cuestionario.preguntas.trim();
    if (!titulo) {
      this.error.set('Ingresa el título del cuestionario.');
      return;
    }
    if (!texto) {
      this.error.set('Agrega al menos una pregunta.');
      return;
    }
    const preguntas = texto
      .split('\n')
      .map((linea) => linea.trim())
      .filter(Boolean)
      .map((linea) => {
        const partes = linea.split('|').map((parte) => parte.trim());
        const tipo = (partes[1] ?? 'abierta').toLowerCase();
        return {
          pregunta: partes[0],
          tipo: ['cerrada', 'abierta', 'likert'].includes(tipo) ? tipo : 'abierta',
          opciones: (partes[2] ?? '')
            .split(',')
            .map((opcion) => opcion.trim())
            .filter(Boolean),
        };
      });
    await this.ejecutar(async () => {
      await this.pPost('/postgres/delta/cuestionarios', {
        titulo,
        descripcion: this.cuestionario.descripcion.trim(),
        tipo: this.cuestionario.tipo,
        anio: this.cuestionario.anio,
        obligatorio: this.cuestionario.obligatorio,
        nivel: this.cuestionario.nivel.trim(),
        grado: this.cuestionario.grado.trim(),
        seccion: this.cuestionario.seccion.trim(),
        preguntas,
      });
      this.cuestionario.titulo = '';
      this.cuestionario.descripcion = '';
      this.cuestionario.preguntas = '';
      this.notice.set('Cuestionario creado.');
      await this.cargarCuestionarios();
    });
  }

  async crearColegio(): Promise<void> {
    if (!this.colegioNuevo.nombre.trim()) {
      this.error.set('Ingresa el nombre del colegio.');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.pPost<{ colegio?: Colegio }>('/postgres/colegios', {
        nombre: this.colegioNuevo.nombre.trim(),
        slug: this.colegioNuevo.slug.trim() || undefined,
      });
      this.colegioNuevo.nombre = '';
      this.colegioNuevo.slug = '';
      this.notice.set(`Colegio creado: ${respuesta.colegio?.nombre ?? 'correctamente'}.`);
      await this.cargarColegios();
    });
  }

  seleccionarColegio(colegio: Colegio): void {
    if (!colegio.slug) return;
    localStorage.setItem('sat_colegio_admin_slug', colegio.slug);
    this.colegioSlug.set(colegio.slug);
    this.notice.set(`Administrando ${colegio.nombre ?? colegio.slug}.`);
    void this.cargarTodo();
  }

  copiarLink(colegio: Colegio): void {
    if (!colegio.enlace_alerta) return;
    const url = `${location.origin}${colegio.enlace_alerta}`;
    navigator.clipboard
      ?.writeText(url)
      .then(() => this.notice.set(`Link copiado: ${url}`))
      .catch(() => window.prompt('Copia el link:', url));
  }

  async togglePermiso(usuario: UsuarioColegio, campo: 'puedeVerReportes' | 'puedeGestionarCasos' | 'activo', event: Event): Promise<void> {
    const checked = (event.target as HTMLInputElement).checked;
    try {
      await this.pPut(`/postgres/colegio/usuarios/${usuario.id}/permisos`, { [campo]: checked });
      this.usuarios.update((items) =>
        items.map((item) =>
          item.id === usuario.id
            ? {
                ...item,
                ...(campo === 'puedeVerReportes' ? { puede_ver_reportes: checked } : {}),
                ...(campo === 'puedeGestionarCasos' ? { puede_gestionar_casos: checked } : {}),
                ...(campo === 'activo' ? { activo: checked } : {}),
              }
            : item,
        ),
      );
    } catch (error) {
      this.error.set(this.mensajeError(error));
      await this.cargarUsuarios();
    }
  }

  async guardarConfiguracion(): Promise<void> {
    await this.ejecutar(async () => {
      await this.pPut('/postgres/colegio/configuracion', this.config);
      this.notice.set('Configuración guardada.');
    });
  }

  async exportar(): Promise<void> {
    try {
      const blob = await this.api.getBlob(`/postgres/dashboard/exportar${this.query()}`, this.scopedHeaders());
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'casos-sat-escolar.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    }
  }

  porcentajeCategoria(categoria: CategoriaAlerta): number {
    return Math.round(((Number(categoria.total) || 0) / this.maxCategoria()) * 100);
  }

  nombreAlerta(alerta: Alerta): string {
    return `${alerta.apellidos ?? ''}, ${alerta.nombres ?? ''}`.replace(/^,\s*/, '');
  }

  fecha(valor?: string): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }

  private async cargarDashboard(): Promise<void> {
    try {
      const [dashboard, indicadores] = await Promise.all([
        this.pGet<DashboardData>(`/postgres/dashboard${this.query()}`),
        this.pGet<Indicadores>(`/postgres/dashboard/indicadores${this.query()}`).catch(() => null),
      ]);
      this.dashboard.set(dashboard);
      this.indicadores.set(indicadores);
    } catch (error) {
      this.dashboard.set(null);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarAlertas(): Promise<void> {
    try {
      const data = await this.pGet<{ alertas?: Alerta[] }>('/postgres/alertas?limit=100');
      this.alertas.set(Array.isArray(data.alertas) ? data.alertas : []);
      this.alertasVisibles.set(5);
    } catch (error) {
      this.alertas.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarRendimiento(): Promise<void> {
    try {
      const data = await this.pGet<RendimientoAlerta[]>('/postgres/rendimiento/alertas?limite=100');
      this.rendimiento.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.rendimiento.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarCuestionarios(): Promise<void> {
    try {
      const data = await this.pGet<Cuestionario[]>('/postgres/delta/cuestionarios');
      this.cuestionarios.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.cuestionarios.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarColegios(): Promise<void> {
    try {
      const data = await this.pGet<Colegio[]>('/postgres/colegios');
      this.colegios.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.colegios.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarUsuarios(): Promise<void> {
    if (!this.esDirector()) {
      this.usuarios.set([]);
      return;
    }
    try {
      const data = await this.pGet<UsuarioColegio[]>('/postgres/colegio/usuarios');
      this.usuarios.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.usuarios.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarConfiguracion(): Promise<void> {
    try {
      const data = await this.pGet<ConfiguracionResponse>('/postgres/colegio');
      const plazos = data.configuracion?.plazos ?? {};
      const publica = data.configuracion?.publica ?? {};
      this.config = {
        alerta_horas: Number(plazos.alerta_horas ?? 24),
        caso_horas: Number(plazos.caso_horas ?? 72),
        derivacion_horas: Number(plazos.derivacion_horas ?? 72),
        alerta_publica_activa: publica.activa !== false,
        correo_psicologia: publica.correo_psicologia ?? '',
        correo_direccion: publica.correo_direccion ?? '',
        telefono_emergencia: publica.telefono_emergencia ?? '',
      };
    } catch (error) {
      this.error.set(this.mensajeError(error));
    }
  }

  private async ejecutar(accion: () => Promise<void>): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.notice.set('');
    this.error.set('');
    try {
      await accion();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  private query(): string {
    const params = new URLSearchParams();
    if (this.anio) params.set('anio', this.anio);
    if (this.seccionId) params.set('seccionId', this.seccionId);
    return params.toString() ? `?${params.toString()}` : '';
  }

  private scopedHeaders(): Record<string, string> {
    return this.colegioSlug() ? { 'x-colegio-slug': this.colegioSlug() } : {};
  }

  private pGet<T>(path: string): Promise<T> {
    return this.api.get<T>(path, this.scopedHeaders());
  }

  private pPost<T>(path: string, body: unknown): Promise<T> {
    return this.api.post<T>(path, body, this.scopedHeaders());
  }

  private pPut<T>(path: string, body: unknown): Promise<T> {
    return this.api.put<T>(path, body, this.scopedHeaders());
  }

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudo completar la solicitud.';
  }
}
