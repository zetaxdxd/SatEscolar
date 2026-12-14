import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { combineLatest } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface SeccionDocente {
  docente_id?: number;
  seccion_id: number;
  nivel?: string;
  grado?: string;
  letra?: string;
  seccion?: string;
  nombre?: string;
  tutor_nombres?: string;
  tutor_apellidos?: string;
  total_estudiantes?: number;
}

interface Periodo {
  id: number;
  nombre?: string;
  anio?: number | string;
  activo?: boolean;
}

interface Asignatura {
  id: number;
  nombre?: string;
  codigo?: string;
  activo?: boolean;
}

interface Trimestre {
  id: number;
  nombre?: string;
  anio?: number;
  orden?: number;
  activo?: boolean;
}

interface CursoPortal {
  seccion: SeccionDocente;
  asignatura: Asignatura;
}

interface FormularioDocente {
  id: number;
  titulo?: string;
  descripcion?: string;
  nivel?: string;
  grado?: string;
  seccion?: string;
  activo?: boolean;
  habilitado?: boolean;
  total_preguntas?: number;
  respuestas_count?: number;
  total_estudiantes?: number;
  seccion_id?: number;
  fecha_habilitacion?: string;
}

interface CampoNota {
  id?: number;
  asignatura_id?: number;
  nombre: string;
  orden?: number;
}

interface NotaGuardada {
  campo: string;
  nota: number | string;
}

interface NotaEstudiante {
  estudiante_id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  seccion?: string;
  notas?: NotaGuardada[];
  observacion?: string | null;
}

interface FilaNota {
  estudiante: NotaEstudiante;
  notas: Record<string, number | null>;
  observacion: string;
}

interface Estudiante {
  id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  nivel?: string;
  grado?: string;
  letra?: string;
  seccion?: string;
  seccion_id?: number;
  activo?: boolean;
}

interface FechaAsistencia {
  fecha: string;
  total?: number;
  asistieron?: number;
  tardanzas?: number;
  faltaron?: number;
}

interface DiaGrupo {
  fecha: string;
  data?: FechaAsistencia;
}

interface RegistroAsistenciaDia {
  id: number;
  nombre: string;
  seccion: string;
  estado: string;
  observacion?: string;
}

interface CursoAsistencia {
  nivel: string;
  grado: string;
  letra: string;
}

interface IncidenciaDocente {
  tipo: string;
  descripcion: string;
  observacion: string;
  derivarA: string;
  motivo: string;
}

interface CodigoRespuesta {
  mensaje?: string;
  codigoDemo?: string;
}

interface ContadorRespuesta {
  total?: number;
}

interface AsistenciaApi {
  estudiante_id: number;
  estado: string;
  observacion?: string | null;
}

const ESTADOS_ASISTENCIA = ['Asistió', 'Tardanza', 'Faltó'];

@Component({
  selector: 'app-docente',
  imports: [FormsModule],
  templateUrl: './docente.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocenteComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly section = signal('doc-salones');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly secciones = signal<SeccionDocente[]>([]);
  readonly periodos = signal<Periodo[]>([]);
  readonly cursos = signal<CursoPortal[]>([]);
  readonly anioSeleccionado = signal('');
  readonly salonSeleccionado = signal('');

  readonly nsSeccionId = signal<number | null>(null);
  readonly nsAsignaturaId = signal<number | null>(null);
  readonly nsTrimestreId = signal<number | null>(null);
  readonly nsAsignaturas = signal<Asignatura[]>([]);
  readonly nsTrimestres = signal<Trimestre[]>([]);
  readonly nsCampos = signal<CampoNota[]>([]);
  readonly nsFilas = signal<FilaNota[]>([]);
  readonly mostrarEliminar = signal(false);
  readonly codigoEnviado = signal(false);
  readonly eliminarMsg = signal('');
  readonly mostrarEscala = signal(true);
  eliminarPassword = '';
  eliminarCodigo = '';

  readonly formularios = signal<FormularioDocente[]>([]);
  readonly evidenciasPendientes = signal(0);
  readonly mostrarEvidencias = signal(false);

  readonly tutorPaso = signal<'salon' | 'estudiantes'>('salon');
  readonly tutorSeccionId = signal<number | null>(null);
  readonly tutorEstudiantes = signal<Estudiante[]>([]);
  readonly tutorCodigoEnviado = signal(false);
  readonly tutorMsg = signal('');
  readonly tutorMsgTipo = signal<'ok' | 'error'>('error');
  readonly tutorCodigo = signal('');
  readonly claveEditandoId = signal<number | null>(null);
  readonly nuevaClave = signal('');
  readonly tutorForm = {
    nombres: '',
    apellidos: '',
    correo: '',
    password: '',
    confirmar: '',
  };

  readonly asisSeccionId = signal<number | null>(null);
  readonly asisFecha = signal(this.hoy());
  readonly asisFechas = signal<FechaAsistencia[]>([]);
  readonly asisVista = signal<'historial' | 'detalle'>('historial');
  readonly asisDetalleFecha = signal('');
  readonly asisRegistros = signal<RegistroAsistenciaDia[]>([]);
  readonly asisMsg = signal('');

  readonly cursoAsistencia = signal<CursoAsistencia | null>(null);
  readonly asisEstudiantes = signal<Estudiante[]>([]);
  readonly asisEstados = signal<Record<number, string>>({});
  readonly asisModo = signal(false);
  readonly asisHoyRegistrada = signal(0);

  readonly estudiantesInc = signal<Estudiante[]>([]);
  readonly incBusqueda = signal('');
  readonly incEstudiante = signal<Estudiante | null>(null);
  incidencia: IncidenciaDocente = {
    tipo: '',
    descripcion: '',
    observacion: '',
    derivarA: '',
    motivo: '',
  };

  readonly diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  readonly horasHorario = ['8 a. m.', '9 a. m.', '10 a. m.', '11 a. m.', '12 p. m.', '1 p. m.'];
  readonly tiposIncidencia = [
    { value: 'tardanza_reiterada', label: 'Tardanza reiterada' },
    { value: 'falta_injustificada', label: 'Falta injustificada' },
    { value: 'agresion', label: 'Agresión' },
    { value: 'vandalismo', label: 'Vandalismo' },
    { value: 'consumo_sospecha', label: 'Consumo sospecha' },
    { value: 'desinteres', label: 'Desinterés' },
    { value: 'otro', label: 'Otro' },
  ];
  readonly nivelesLogro = [
    {
      codigo: 'AD',
      nombre: 'Logro destacado',
      descripcion:
        'El estudiante evidencia un nivel superior a lo esperado respecto a la competencia y demuestra aprendizajes que van más allá del nivel esperado.',
    },
    {
      codigo: 'A',
      nombre: 'Logro esperado',
      descripcion:
        'El estudiante evidencia el nivel esperado respecto a la competencia, demostrando manejo satisfactorio en las tareas propuestas y en el tiempo programado.',
    },
    {
      codigo: 'B',
      nombre: 'En proceso',
      descripcion:
        'El estudiante está próximo o cerca al nivel esperado respecto a la competencia y requiere acompañamiento durante un tiempo razonable para lograrlo.',
    },
    {
      codigo: 'C',
      nombre: 'En inicio',
      descripcion:
        'El estudiante muestra un progreso mínimo en la competencia, evidencia dificultades y necesita mayor tiempo de acompañamiento e intervención docente.',
    },
  ];

  private iniciado = false;

  readonly esTutor = computed(() => Boolean(this.auth.user()?.esTutor));

  readonly anios = computed(() => {
    const valores = this.periodos()
      .map((periodo) => String(periodo.anio ?? ''))
      .filter(Boolean);
    const actual = String(new Date().getFullYear());
    return [...new Set([actual, ...valores])].sort((a, b) => b.localeCompare(a));
  });

  readonly totalCursos = computed(() => this.cursos().length);

  readonly formulariosActivos = computed(
    () => this.formularios().filter((formulario) => formulario.habilitado).length,
  );

  readonly formulariosPendientes = computed(
    () => this.formularios().filter((formulario) => !formulario.habilitado).length,
  );

  readonly nsBimestreTexto = computed(() => {
    const trimestre = this.nsTrimestres().find(
      (item) => Number(item.id) === Number(this.nsTrimestreId()),
    );
    return trimestre?.nombre ?? 'Bimestre';
  });

  readonly nsResumen = computed(() => {
    const filas = this.nsFilas();
    let enC = 0;
    let sinRegistrar = 0;
    for (const fila of filas) {
      const promedio = this.promedioFila(fila);
      if (!promedio) {
        sinRegistrar += 1;
        continue;
      }
      if (promedio.valor < 11) enC += 1;
    }
    return { total: filas.length, enC, sinRegistrar };
  });

  readonly correoDocente = computed(() => {
    const user = this.auth.user();
    return (user?.correo || user?.email || '').trim();
  });

  readonly asisResumen = computed(() => {
    const cuenta: Record<string, number> = { 'Asistió': 0, Tardanza: 0, 'Faltó': 0 };
    for (const registro of this.asisRegistros()) {
      if (registro.estado in cuenta) cuenta[registro.estado] += 1;
    }
    return cuenta;
  });

  readonly asisGrupos = computed(() => {
    const fechas = this.asisFechas();
    const porFecha = new Map(fechas.map((item) => [this.isoDe(item.fecha), item]));
    const lunes = this.lunesDe(new Date());
    const semanaActual: DiaGrupo[] = [];
    for (let i = 0; i < 5; i += 1) {
      const dia = new Date(lunes);
      dia.setDate(lunes.getDate() + i);
      const iso = this.isoFecha(dia);
      semanaActual.push({ fecha: iso, data: porFecha.get(iso) });
    }
    const ult4: DiaGrupo[] = [];
    for (let semana = 1; semana <= 4; semana += 1) {
      const inicio = new Date(lunes);
      inicio.setDate(lunes.getDate() - semana * 7);
      for (let i = 0; i < 5; i += 1) {
        const dia = new Date(inicio);
        dia.setDate(inicio.getDate() + i);
        const iso = this.isoFecha(dia);
        const data = porFecha.get(iso);
        if (data) ult4.push({ fecha: iso, data });
      }
    }
    const corte = new Date(lunes);
    corte.setDate(corte.getDate() - 28);
    const antiguas: DiaGrupo[] = fechas
      .filter((item) => this.parseFecha(item.fecha).getTime() < corte.getTime())
      .map((item) => ({ fecha: this.isoDe(item.fecha), data: item }));
    return { semanaActual, ult4, antiguas };
  });

  readonly sugerenciasInc = computed(() => {
    if (this.incEstudiante()) return [];
    const query = this.incBusqueda().trim().toLowerCase();
    if (query.length < 2) return [];
    return this.estudiantesInc()
      .filter((estudiante) =>
        `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 8);
  });

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, query]) => {
        const section = params.get('section') || 'doc-salones';
        this.section.set(section);
        this.error.set('');
        this.notice.set('');
        void this.cargarSeccion(section, query);
      });
  }

  tituloSeccion(): string {
    const titulos: Record<string, string> = {
      'doc-salones': 'Mis cursos',
      'doc-inicio': 'Tomar asistencia',
      'doc-notas': 'Notas por campos',
      'doc-cuestionarios': 'Cuestionarios',
      'doc-evidencias': 'Evidencias',
      'doc-tutoria': 'Registrar estudiantes',
      'doc-asistencias': 'Registro de asistencias',
      incidencia: 'Registrar incidencia',
    };
    return titulos[this.section()] ?? 'Portal docente';
  }

  subtituloSeccion(): string {
    const subtitulos: Record<string, string> = {
      'doc-salones': 'Cursos y secciones asignados para el periodo seleccionado.',
      'doc-inicio': 'Lista de estudiantes del salón seleccionado.',
      'doc-notas': 'Agrega campos de evaluación y registra notas de 0 a 20 por bimestre.',
      'doc-cuestionarios': 'Gestiona los formularios asignados a tus salones.',
      'doc-evidencias': 'Consulta las evidencias recibidas para revisión.',
      'doc-tutoria': 'Matricula a los estudiantes de tu salón de tutoría.',
      'doc-asistencias': 'Revisa el historial acumulado día por día.',
      incidencia: 'Reporta una incidencia y derívala si es necesario.',
    };
    return subtitulos[this.section()] ?? '';
  }

  gradoSeccion(seccion?: SeccionDocente | null): string {
    if (!seccion) return '';
    return `${seccion.grado ?? ''} ${seccion.letra ?? ''}`.trim();
  }

  nombreSeccion(seccion?: SeccionDocente | null): string {
    if (!seccion) return '';
    return seccion.seccion || seccion.nombre || this.gradoSeccion(seccion);
  }

  nombreSeccionId(id: number | null): string {
    if (!id) return '';
    return this.nombreSeccion(this.secciones().find((seccion) => seccion.seccion_id === id));
  }

  nombreAsignatura(id: number | null): string {
    if (!id) return '—';
    return this.nsAsignaturas().find((asignatura) => asignatura.id === id)?.nombre || '—';
  }

  nombreEstudiante(estudiante?: Estudiante | NotaEstudiante | null): string {
    if (!estudiante) return '';
    return `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.trim();
  }

  seccionEstudiante(estudiante?: Estudiante | NotaEstudiante | null): string {
    if (!estudiante) return '';
    return (
      estudiante.seccion ||
      `${(estudiante as Estudiante).grado ?? ''} ${(estudiante as Estudiante).letra ?? ''}`.trim()
    );
  }

  semanaLabel(): string {
    const hoy = new Date();
    const dia = hoy.getDay() || 7;
    const lunes = new Date(hoy);
    lunes.setDate(hoy.getDate() - dia + 1);
    const sabado = new Date(lunes);
    sabado.setDate(lunes.getDate() + 5);
    const formato: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    return `${lunes.toLocaleDateString('es-PE', formato)} - ${sabado.toLocaleDateString('es-PE', {
      ...formato,
      year: 'numeric',
    })}`;
  }

  fechaHoyLabel(): string {
    const texto = new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  fechaLarga(valor?: string): string {
    if (!valor) return '—';
    const fecha = this.parseFecha(valor);
    return fecha.toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  fecha(valor?: string, conHora = false): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor.slice(0, 16).replace('T', ' ');
    return fecha.toLocaleString('es-PE', conHora
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { dateStyle: 'medium' });
  }

  letraDesdeNota(nota: number): string {
    if (nota >= 18) return 'AD';
    if (nota >= 14) return 'A';
    if (nota >= 11) return 'B';
    return 'C';
  }

  promedioFila(fila: FilaNota): { valor: number; letra: string } | null {
    const valores = Object.values(fila.notas).filter(
      (valor): valor is number => typeof valor === 'number' && Number.isFinite(valor),
    );
    if (!valores.length) return null;
    const promedio = valores.reduce((total, valor) => total + valor, 0) / valores.length;
    return { valor: promedio, letra: this.letraDesdeNota(promedio) };
  }

  setNota(fila: FilaNota, campo: string, valor: unknown): void {
    let nota: number | null = null;
    if (valor !== null && valor !== undefined && String(valor).trim() !== '') {
      const numero = Number(valor);
      if (Number.isFinite(numero)) nota = Math.min(20, Math.max(0, numero));
    }
    this.nsFilas.set(
      this.nsFilas().map((item) =>
        item === fila ? { ...item, notas: { ...item.notas, [campo]: nota } } : item,
      ),
    );
  }

  setObservacion(fila: FilaNota, valor: unknown): void {
    const texto = String(valor ?? '');
    this.nsFilas.set(
      this.nsFilas().map((item) => (item === fila ? { ...item, observacion: texto } : item)),
    );
  }

  passwordPautas(): { label: string; ok: boolean }[] {
    const clave = this.tutorForm.password;
    return [
      { label: 'Mínimo 8 caracteres', ok: clave.length >= 8 },
      { label: 'Una mayúscula', ok: /[A-ZÁÉÍÓÚÑ]/.test(clave) },
      { label: 'Una minúscula', ok: /[a-záéíóúñ]/.test(clave) },
      { label: 'Un número', ok: /\d/.test(clave) },
    ];
  }

  estadoAsistencia(id: number): string {
    return this.asisEstados()[id] ?? 'Asistió';
  }

  estadoClase(estado?: string): string {
    const valor = String(estado ?? '').toLowerCase();
    if (valor.includes('tardanza')) return 'tardanza';
    if (valor.includes('falt')) return 'falto';
    return 'asistio';
  }

  async onFiltroPortalChange(): Promise<void> {
    await this.cargarCursosPortal();
  }

  abrirAsistencia(curso: CursoPortal): void {
    void this.router.navigate(['/app/docente/doc-inicio'], {
      queryParams: {
        nivel: curso.seccion.nivel,
        grado: curso.seccion.grado,
        seccion: curso.seccion.letra,
      },
    });
  }

  abrirNotasCurso(curso: CursoPortal): void {
    void this.router.navigate(['/app/docente/doc-notas'], {
      queryParams: {
        seccionId: curso.seccion.seccion_id,
        asignaturaId: curso.asignatura.id,
      },
    });
  }

  irCuestionarios(): void {
    void this.router.navigate(['/app/docente/doc-cuestionarios']);
  }

  volverCursos(): void {
    void this.router.navigate(['/app/docente/doc-salones']);
  }

  async onNotasSeccionChange(seccionId: number | null): Promise<void> {
    this.nsSeccionId.set(seccionId ? Number(seccionId) : null);
    this.nsAsignaturaId.set(null);
    this.nsAsignaturas.set([]);
    this.nsCampos.set([]);
    this.nsFilas.set([]);
    await this.cargarAsignaturasNotas(true);
  }

  async onNotasCursoChange(asignaturaId: number | null): Promise<void> {
    this.nsAsignaturaId.set(asignaturaId ? Number(asignaturaId) : null);
    await this.prepararNotas(true);
  }

  async onNotasTrimestreChange(trimestreId: number | null): Promise<void> {
    this.nsTrimestreId.set(trimestreId ? Number(trimestreId) : null);
    await this.cargarNotasActual();
  }

  async agregarCampoNota(): Promise<void> {
    const asignaturaId = this.nsAsignaturaId();
    if (!asignaturaId) {
      this.error.set('Selecciona un curso primero.');
      return;
    }
    const nombres = new Set(this.nsCampos().map((campo) => campo.nombre));
    let numero = this.nsCampos().length + 1;
    while (nombres.has(`Campo ${numero}`)) numero += 1;
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<{ campo?: CampoNota }>(
        '/postgres/docentes/me/campos',
        { asignaturaId, nombre: `Campo ${numero}` },
      );
      if (!respuesta.campo) return;
      const campo = respuesta.campo;
      this.nsCampos.set([...this.nsCampos(), campo]);
      this.nsFilas.set(
        this.nsFilas().map((fila) => ({
          ...fila,
          notas: { ...fila.notas, [campo.nombre]: null },
        })),
      );
    });
  }

  async renombrarCampo(campo: CampoNota, valor: string): Promise<void> {
    const nombre = String(valor ?? '').trim();
    if (!nombre || nombre === campo.nombre) return;
    if (!campo.id) {
      this.nsCampos.set(
        this.nsCampos().map((item) => (item === campo ? { ...item, nombre } : item)),
      );
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.put<{ campo?: CampoNota }>(
        `/postgres/docentes/me/campos/${campo.id}`,
        { nombre },
      );
      const nuevo = respuesta.campo?.nombre ?? nombre;
      this.nsCampos.set(
        this.nsCampos().map((item) => (item === campo ? { ...item, nombre: nuevo } : item)),
      );
      this.nsFilas.set(
        this.nsFilas().map((fila) => {
          if (!(campo.nombre in fila.notas)) return fila;
          const notas = { ...fila.notas };
          notas[nuevo] = notas[campo.nombre];
          delete notas[campo.nombre];
          return { ...fila, notas };
        }),
      );
    });
  }

  async quitarCampo(campo: CampoNota): Promise<void> {
    if (!window.confirm(`¿Quitar el campo "${campo.nombre}"? Se borrarán todas sus notas guardadas.`)) {
      return;
    }
    if (!campo.id) {
      this.nsCampos.set(this.nsCampos().filter((item) => item !== campo));
      this.nsFilas.set(
        this.nsFilas().map((fila) => {
          const notas = { ...fila.notas };
          delete notas[campo.nombre];
          return { ...fila, notas };
        }),
      );
      return;
    }
    await this.ejecutar(async () => {
      await this.api.delete(`/postgres/docentes/me/campos/${campo.id}`);
      this.nsCampos.set(this.nsCampos().filter((item) => item !== campo));
      this.nsFilas.set(
        this.nsFilas().map((fila) => {
          const notas = { ...fila.notas };
          delete notas[campo.nombre];
          return { ...fila, notas };
        }),
      );
      this.notice.set(`Campo "${campo.nombre}" eliminado.`);
    });
  }

  async guardarNotas(): Promise<void> {
    if (!this.nsAsignaturaId() || !this.nsTrimestreId()) {
      this.error.set('Selecciona curso y bimestre.');
      return;
    }
    if (!this.nsCampos().length) {
      this.error.set('Agrega al menos un campo de nota.');
      return;
    }
    if (this.nsCampos().some((campo) => !campo.nombre.trim())) {
      this.error.set('Ponle nombre a todos los campos antes de guardar.');
      return;
    }
    const registros: { estudianteId: number; campo: string; nota: number }[] = [];
    const observaciones: { estudianteId: number; texto: string }[] = [];
    for (const fila of this.nsFilas()) {
      for (const campo of this.nsCampos()) {
        const nota = fila.notas[campo.nombre];
        if (typeof nota === 'number' && Number.isFinite(nota)) {
          registros.push({
            estudianteId: fila.estudiante.estudiante_id,
            campo: campo.nombre,
            nota,
          });
        }
      }
      observaciones.push({
        estudianteId: fila.estudiante.estudiante_id,
        texto: fila.observacion.trim(),
      });
    }
    if (!registros.length) {
      this.error.set('Elige al menos una nota antes de guardar.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.put('/postgres/docentes/me/notas-simples', {
        asignaturaId: this.nsAsignaturaId(),
        trimestreId: this.nsTrimestreId(),
        registros,
      });
      await this.api.put('/postgres/docentes/me/observaciones', {
        trimestreId: this.nsTrimestreId(),
        observaciones,
      });
      this.notice.set(
        `Notas guardadas (${registros.length} registros) en ${this.nsBimestreTexto()}.`,
      );
      await this.cargarNotasActual();
    });
  }

  abrirEliminarNotas(): void {
    if (!this.nsAsignaturaId() || !this.nsTrimestreId() || !this.nsSeccionId()) {
      this.error.set('Selecciona sección, curso y bimestre.');
      return;
    }
    if (!this.correoDocente()) {
      this.error.set('No se pudo obtener tu correo. Cierra sesión y vuelve a entrar.');
      return;
    }
    this.eliminarPassword = '';
    this.eliminarCodigo = '';
    this.eliminarMsg.set('');
    this.codigoEnviado.set(false);
    this.mostrarEliminar.set(true);
  }

  cerrarEliminarNotas(): void {
    this.mostrarEliminar.set(false);
    this.eliminarMsg.set('');
    this.codigoEnviado.set(false);
  }

  async solicitarCodigoEliminar(): Promise<void> {
    const correo = this.correoDocente();
    if (!correo) {
      this.eliminarMsg.set('No se pudo obtener tu correo.');
      return;
    }
    if (!this.eliminarPassword) {
      this.eliminarMsg.set('Ingresa tu contraseña para verificar.');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<CodigoRespuesta>('/verification/solicitar', {
        email: correo,
        tipo: 'eliminar_notas',
        datos: {
          correo,
          password: this.eliminarPassword,
          asignaturaId: this.nsAsignaturaId(),
          trimestreId: this.nsTrimestreId(),
          seccionId: this.nsSeccionId(),
          tipo: 'eliminar_notas',
        },
      });
      this.eliminarMsg.set(respuesta.mensaje || 'Código enviado a tu correo.');
      this.codigoEnviado.set(true);
      if (respuesta.codigoDemo) {
        this.eliminarMsg.set(`${this.eliminarMsg()} (Demo: ${respuesta.codigoDemo})`);
        this.eliminarCodigo = respuesta.codigoDemo;
      }
    });
  }

  async verificarEliminarNotas(): Promise<void> {
    const correo = this.correoDocente();
    const codigo = this.eliminarCodigo.trim();
    if (!codigo) {
      this.eliminarMsg.set('Ingresa el código.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/verification/verificar', { email: correo, codigo });
      const respuesta = await this.api.delete<{ total?: number }>(
        '/postgres/docentes/me/notas-simples',
        { asignaturaId: this.nsAsignaturaId(), trimestreId: this.nsTrimestreId() },
      );
      await this.api
        .delete('/postgres/docentes/me/observaciones', { trimestreId: this.nsTrimestreId() })
        .catch(() => undefined);
      this.notice.set(`Notas eliminadas (${respuesta?.total ?? 0} registros).`);
      this.cerrarEliminarNotas();
      await this.cargarNotasActual();
    });
  }

  async habilitarFormulario(formulario: FormularioDocente): Promise<void> {
    await this.ejecutar(async () => {
      await this.api.post(`/postgres/docentes/me/formularios/${formulario.id}/habilitar`, {});
      this.notice.set('Formulario habilitado para los estudiantes de la sección.');
      await this.cargarFormulariosDocente();
    });
  }

  toggleEvidencias(): void {
    this.mostrarEvidencias.set(!this.mostrarEvidencias());
  }

  async continuarTutoria(): Promise<void> {
    if (!this.tutorSeccionId()) {
      this.tutorMsg.set('Selecciona el salón que vas a registrar para continuar.');
      this.tutorMsgTipo.set('error');
      return;
    }
    this.tutorMsg.set('');
    this.tutorPaso.set('estudiantes');
    await this.cargarTutorEstudiantes();
  }

  volverTutoria(): void {
    this.tutorPaso.set('salon');
    this.tutorMsg.set('');
  }

  async solicitarCodigoEstudiante(): Promise<void> {
    const { nombres, apellidos, correo, password, confirmar } = this.tutorForm;
    if (!nombres.trim() || !apellidos.trim() || !correo.trim() || !this.tutorSeccionId()) {
      this.tutorMsg.set('Completa todos los campos del estudiante.');
      this.tutorMsgTipo.set('error');
      return;
    }
    if (password !== confirmar) {
      this.tutorMsg.set('Las contraseñas no coinciden.');
      this.tutorMsgTipo.set('error');
      return;
    }
    if (this.passwordPautas().some((pauta) => !pauta.ok)) {
      this.tutorMsg.set('La contraseña debe tener al menos 8 caracteres, mayúscula, minúscula y número.');
      this.tutorMsgTipo.set('error');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<CodigoRespuesta>('/verification/solicitar', {
        email: correo.trim(),
        tipo: 'estudiante',
        datos: {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          correo: correo.trim(),
          password,
          seccionId: this.tutorSeccionId(),
          tipo: 'estudiante',
        },
      });
      this.tutorMsgTipo.set('ok');
      this.tutorMsg.set(respuesta.mensaje || 'Código enviado. Revisa tu correo.');
      this.tutorCodigoEnviado.set(true);
      if (respuesta.codigoDemo) {
        this.tutorMsg.set(`${this.tutorMsg()} (Demo: ${respuesta.codigoDemo})`);
        this.tutorCodigo.set(respuesta.codigoDemo);
      }
    });
  }

  async verificarCrearEstudiante(): Promise<void> {
    const codigo = this.tutorCodigo().trim();
    if (!codigo) {
      this.tutorMsg.set('Ingresa el código.');
      this.tutorMsgTipo.set('error');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<CodigoRespuesta>('/verification/verificar', {
        email: this.tutorForm.correo.trim(),
        codigo,
      });
      this.tutorMsgTipo.set('ok');
      this.tutorMsg.set(respuesta.mensaje || 'Estudiante creado tras verificar.');
      this.tutorForm.nombres = '';
      this.tutorForm.apellidos = '';
      this.tutorForm.correo = '';
      this.tutorForm.password = '';
      this.tutorForm.confirmar = '';
      this.tutorCodigo.set('');
      this.tutorCodigoEnviado.set(false);
      await this.cargarTutorEstudiantes();
    });
  }

  restablecerClave(estudiante: Estudiante): void {
    this.claveEditandoId.set(estudiante.id);
    this.nuevaClave.set('');
  }

  cancelarClave(): void {
    this.claveEditandoId.set(null);
    this.nuevaClave.set('');
  }

  async guardarClave(estudiante: Estudiante): Promise<void> {
    const clave = this.nuevaClave().trim();
    if (clave.length < 8 || !/[A-ZÁÉÍÓÚÑ]/.test(clave) || !/[a-záéíóúñ]/.test(clave) || !/\d/.test(clave)) {
      this.error.set('La contraseña debe tener al menos 8 caracteres, mayúscula, minúscula y número.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.patch(`/postgres/docentes/me/estudiantes/${estudiante.id}`, {
        contraseña: clave,
      });
      this.notice.set('Clave actualizada.');
      this.cancelarClave();
      await this.cargarTutorEstudiantes();
    });
  }

  async onAsisSeccionChange(seccionId: number | null): Promise<void> {
    this.asisSeccionId.set(seccionId ? Number(seccionId) : null);
    await this.cargarFechasAsistencia();
  }

  async buscarDia(): Promise<void> {
    if (!this.asisFecha()) {
      this.error.set('Elige un día para buscar.');
      return;
    }
    await this.verDia(this.asisFecha());
  }

  async verDia(fecha: string): Promise<void> {
    this.asisVista.set('detalle');
    this.asisDetalleFecha.set(fecha);
    this.asisRegistros.set([]);
    this.asisMsg.set('');
    try {
      if (!this.secciones().length) {
        this.secciones.set(
          await this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones'),
        );
      }
      const seccionId = this.asisSeccionId();
      const filtradas = seccionId
        ? this.secciones().filter((seccion) => Number(seccion.seccion_id) === seccionId)
        : this.secciones();
      const listas = await Promise.all(
        filtradas.map((seccion) =>
          this.api
            .get<Estudiante[]>(`/postgres/estudiantes?seccionId=${seccion.seccion_id}`)
            .catch(() => []),
        ),
      );
      const alumnos = listas.flat();
      const asistencias = await this.api
        .get<AsistenciaApi[]>(`/postgres/asistencias?fecha=${encodeURIComponent(fecha)}`)
        .catch(() => []);
      const porEstudiante = new Map<number, AsistenciaApi>(
        asistencias.map((asistencia) => [Number(asistencia.estudiante_id), asistencia] as const),
      );
      this.asisRegistros.set(
        alumnos.map((estudiante) => ({
          id: estudiante.id,
          nombre: this.nombreEstudiante(estudiante),
          seccion: this.seccionEstudiante(estudiante),
          estado: porEstudiante.get(estudiante.id)?.estado || 'Asistió',
          observacion: porEstudiante.get(estudiante.id)?.observacion || '',
        })),
      );
    } catch (error) {
      this.error.set(this.mensajeError(error));
    }
  }

  ciclarEstado(registro: RegistroAsistenciaDia): void {
    const siguiente =
      ESTADOS_ASISTENCIA[
        (ESTADOS_ASISTENCIA.indexOf(registro.estado) + 1) % ESTADOS_ASISTENCIA.length
      ];
    this.asisRegistros.set(
      this.asisRegistros().map((item) =>
        item === registro ? { ...item, estado: siguiente } : item,
      ),
    );
  }

  volverHistorial(): void {
    this.asisVista.set('historial');
    this.asisMsg.set('');
    void this.cargarFechasAsistencia();
  }

  async guardarDia(): Promise<void> {
    if (!this.asisRegistros().length) {
      this.asisMsg.set('No hay estudiantes para guardar.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/postgres/asistencias', {
        fecha: this.asisDetalleFecha(),
        registros: this.asisRegistros().map((registro) => ({
          estudianteId: registro.id,
          estado: registro.estado,
        })),
      });
      this.asisMsg.set('Cambios guardados.');
      await this.cargarFechasAsistencia();
    });
  }

  toggleModoCurso(): void {
    if (!this.asisEstudiantes().length) {
      this.error.set('Selecciona Asistencia desde uno de tus cursos.');
      return;
    }
    this.asisModo.set(!this.asisModo());
  }

  ciclarEstadoCurso(estudiante: Estudiante): void {
    const actual = this.estadoAsistencia(estudiante.id);
    const siguiente =
      ESTADOS_ASISTENCIA[(ESTADOS_ASISTENCIA.indexOf(actual) + 1) % ESTADOS_ASISTENCIA.length];
    this.asisEstados.set({ ...this.asisEstados(), [estudiante.id]: siguiente });
  }

  async guardarAsistenciaCurso(): Promise<void> {
    const registros = this.asisEstudiantes().map((estudiante) => ({
      estudianteId: estudiante.id,
      estado: this.estadoAsistencia(estudiante.id),
    }));
    if (!registros.length) {
      this.error.set('Marca al menos una asistencia antes de guardar.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/postgres/asistencias', { fecha: this.hoy(), registros });
      this.notice.set('Asistencia guardada correctamente.');
      this.asisModo.set(false);
      await this.cargarCursoActual();
    });
  }

  onIncBusqueda(valor: string): void {
    this.incBusqueda.set(valor);
    if (
      this.incEstudiante() &&
      valor.trim() !== this.nombreEstudiante(this.incEstudiante())
    ) {
      this.incEstudiante.set(null);
    }
  }

  seleccionarEstudianteInc(estudiante: Estudiante): void {
    this.incEstudiante.set(estudiante);
    this.incBusqueda.set(this.nombreEstudiante(estudiante));
  }

  async crearIncidencia(): Promise<void> {
    const estudiante = this.incEstudiante();
    if (!estudiante) {
      this.error.set('Selecciona un estudiante.');
      return;
    }
    if (!this.incidencia.tipo || !this.incidencia.descripcion.trim()) {
      this.error.set('Selecciona el tipo y escribe la descripción.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/postgres/incidencias', {
        estudiante_id: estudiante.id,
        tipo: this.incidencia.tipo,
        descripcion: this.incidencia.descripcion.trim(),
        observacion: this.incidencia.observacion.trim() || null,
        derivar_a: this.incidencia.derivarA || null,
        motivo_derivacion:
          this.incidencia.motivo.trim() || this.incidencia.descripcion.trim(),
        informe: this.incidencia.observacion.trim() || null,
      });
      this.notice.set('Incidencia registrada.');
      this.incEstudiante.set(null);
      this.incBusqueda.set('');
      this.incidencia = { tipo: '', descripcion: '', observacion: '', derivarA: '', motivo: '' };
    });
  }

  private async cargarSeccion(section: string, query: ParamMap): Promise<void> {
    this.loading.set(!this.iniciado);
    try {
      switch (section) {
        case 'doc-salones':
          await this.cargarPortal();
          break;
        case 'doc-inicio':
          await this.cargarCursoAsistencia(query);
          break;
        case 'doc-notas':
          await this.cargarNotas(query);
          break;
        case 'doc-cuestionarios':
          await this.cargarFormulariosDocente();
          break;
        case 'doc-evidencias':
          await this.cargarEvidencias();
          break;
        case 'doc-tutoria':
          await this.cargarTutoria();
          break;
        case 'doc-asistencias':
          await this.cargarAsistenciasHistorial();
          break;
        case 'incidencia':
          await this.cargarIncidenciasEstudiantes();
          break;
        default:
          await this.cargarPortal();
      }
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.iniciado = true;
      this.loading.set(false);
    }
  }

  private async cargarPortal(): Promise<void> {
    const [secciones, periodos] = await Promise.all([
      this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones'),
      this.api.get<Periodo[]>('/postgres/periodos-academicos?todos=1'),
    ]);
    this.secciones.set(Array.isArray(secciones) ? secciones : []);
    this.periodos.set(Array.isArray(periodos) ? periodos : []);
    if (!this.anioSeleccionado()) {
      this.anioSeleccionado.set(this.anios()[0] ?? String(new Date().getFullYear()));
    }
    await this.cargarCursosPortal();
  }

  private async cargarCursosPortal(): Promise<void> {
    const seccionId = Number(this.salonSeleccionado());
    const secciones = this.secciones().filter(
      (seccion) => !seccionId || Number(seccion.seccion_id) === seccionId,
    );
    const resultados = await Promise.all(
      secciones.map(async (seccion) => ({
        seccion,
        asignaturas: await this.api
          .get<Asignatura[]>(`/postgres/asignaturas?seccionId=${seccion.seccion_id}`)
          .catch(() => []),
      })),
    );
    this.cursos.set(
      resultados.flatMap(({ seccion, asignaturas }) =>
        asignaturas.map((asignatura) => ({ seccion, asignatura })),
      ),
    );
  }

  private async cargarNotas(query: ParamMap): Promise<void> {
    const [secciones, trimestres] = await Promise.all([
      this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones'),
      this.api.get<Trimestre[]>('/postgres/trimestres-academicos'),
    ]);
    this.secciones.set(Array.isArray(secciones) ? secciones : []);
    const anio = new Date().getFullYear();
    const delAnio = (trimestres ?? []).filter((trimestre) => Number(trimestre.anio) === anio);
    this.nsTrimestres.set(delAnio.length ? delAnio : (trimestres ?? []));

    const preSeccion =
      Number(query.get('seccionId')) ||
      this.nsSeccionId() ||
      this.secciones()[0]?.seccion_id ||
      null;
    const preAsignatura = Number(query.get('asignaturaId')) || this.nsAsignaturaId();
    this.nsSeccionId.set(preSeccion);
    this.nsAsignaturaId.set(preAsignatura || null);
    if (!preSeccion) {
      this.nsAsignaturas.set([]);
      this.nsCampos.set([]);
      this.nsFilas.set([]);
      return;
    }
    const asignaturas = await this.api.get<Asignatura[]>(
      `/postgres/asignaturas?seccionId=${preSeccion}`,
    );
    this.nsAsignaturas.set(Array.isArray(asignaturas) ? asignaturas : []);
    const asignaturaId = this.nsAsignaturas().some(
      (asignatura) => asignatura.id === preAsignatura,
    )
      ? preAsignatura
      : (this.nsAsignaturas()[0]?.id ?? null);
    this.nsAsignaturaId.set(asignaturaId);
    if (!asignaturaId) {
      this.nsCampos.set([]);
      this.nsFilas.set([]);
      return;
    }
    await this.prepararNotas(true);
  }

  private async cargarAsignaturasNotas(autoPendiente: boolean): Promise<void> {
    const seccionId = this.nsSeccionId();
    if (!seccionId) {
      this.nsAsignaturas.set([]);
      return;
    }
    const asignaturas = await this.api.get<Asignatura[]>(
      `/postgres/asignaturas?seccionId=${seccionId}`,
    );
    this.nsAsignaturas.set(Array.isArray(asignaturas) ? asignaturas : []);
    const actual = this.nsAsignaturaId();
    const asignaturaId = this.nsAsignaturas().some((asignatura) => asignatura.id === actual)
      ? actual
      : (this.nsAsignaturas()[0]?.id ?? null);
    this.nsAsignaturaId.set(asignaturaId);
    if (asignaturaId) {
      await this.prepararNotas(autoPendiente);
    }
  }

  private async prepararNotas(autoPendiente: boolean): Promise<void> {
    const seccionId = this.nsSeccionId();
    const asignaturaId = this.nsAsignaturaId();
    if (!seccionId || !asignaturaId) return;
    const campos = await this.api.get<CampoNota[]>(
      `/postgres/docentes/me/campos?asignaturaId=${asignaturaId}`,
    );
    this.nsCampos.set(Array.isArray(campos) ? campos : []);
    if (autoPendiente) {
      const pendiente = await this.buscarTrimestrePendiente(seccionId, asignaturaId);
      if (pendiente) this.nsTrimestreId.set(pendiente);
    }
    if (!this.nsTrimestreId()) {
      this.nsTrimestreId.set(this.nsTrimestres()[0]?.id ?? null);
    }
    await this.cargarNotasActual();
  }

  private async buscarTrimestrePendiente(
    seccionId: number,
    asignaturaId: number,
  ): Promise<number | null> {
    for (const trimestre of this.nsTrimestres()) {
      try {
        const filas = await this.api.get<NotaEstudiante[]>(
          `/postgres/docentes/me/notas-simples?seccionId=${seccionId}&asignaturaId=${asignaturaId}&trimestreId=${trimestre.id}`,
        );
        if (!filas.length) return trimestre.id;
        if (!filas.every((fila) => (fila.notas || []).length > 0)) return trimestre.id;
      } catch {
        return trimestre.id;
      }
    }
    return this.nsTrimestres()[0]?.id ?? null;
  }

  private async cargarNotasActual(): Promise<void> {
    const seccionId = this.nsSeccionId();
    const asignaturaId = this.nsAsignaturaId();
    const trimestreId = this.nsTrimestreId();
    if (!seccionId || !asignaturaId || !trimestreId) {
      this.nsFilas.set([]);
      return;
    }
    const datos = await this.api.get<NotaEstudiante[]>(
      `/postgres/docentes/me/notas-simples?seccionId=${seccionId}&asignaturaId=${asignaturaId}&trimestreId=${trimestreId}`,
    );
    let campos = this.nsCampos();
    const guardados = [
      ...new Set(
        (datos ?? []).flatMap((estudiante) =>
          (estudiante.notas || []).map((nota) => nota.campo),
        ),
      ),
    ];
    if (!campos.length && guardados.length) {
      for (const nombre of guardados) {
        try {
          await this.api.post('/postgres/docentes/me/campos', { asignaturaId, nombre });
        } catch {
          // El campo pudo haberse creado antes: continuamos.
        }
      }
      campos = await this.api.get<CampoNota[]>(
        `/postgres/docentes/me/campos?asignaturaId=${asignaturaId}`,
      );
      this.nsCampos.set(campos);
    } else if (guardados.length) {
      const existentes = new Set(campos.map((campo) => campo.nombre));
      const extra = guardados
        .filter((nombre) => !existentes.has(nombre))
        .map((nombre) => ({ nombre }));
      if (extra.length) {
        campos = [...campos, ...extra];
        this.nsCampos.set(campos);
      }
    }
    this.nsFilas.set(
      (datos ?? []).map((estudiante) => {
        const notas: Record<string, number | null> = {};
        for (const campo of campos) {
          const encontrada = (estudiante.notas || []).find(
            (nota) => nota.campo === campo.nombre,
          );
          const valor = encontrada ? Number(encontrada.nota) : null;
          notas[campo.nombre] =
            valor !== null && Number.isFinite(valor) ? valor : null;
        }
        return {
          estudiante,
          notas,
          observacion: estudiante.observacion ?? '',
        };
      }),
    );
  }

  private async cargarFormulariosDocente(): Promise<void> {
    const data = await this.api.get<FormularioDocente[]>('/postgres/docentes/me/formularios');
    this.formularios.set(Array.isArray(data) ? data : []);
  }

  private async cargarEvidencias(): Promise<void> {
    try {
      const data = await this.api.get<ContadorRespuesta>('/estudiantes/incidentes/contador');
      this.evidenciasPendientes.set(Number(data?.total ?? 0));
    } catch {
      this.evidenciasPendientes.set(0);
    }
  }

  private async cargarTutoria(): Promise<void> {
    const secciones = await this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones');
    this.secciones.set(Array.isArray(secciones) ? secciones : []);
    if (this.secciones().length === 1) {
      this.tutorSeccionId.set(this.secciones()[0].seccion_id);
      this.tutorPaso.set('estudiantes');
      await this.cargarTutorEstudiantes();
      return;
    }
    this.tutorPaso.set('salon');
  }

  private async cargarTutorEstudiantes(): Promise<void> {
    const seccionId = this.tutorSeccionId();
    if (!seccionId) {
      this.tutorEstudiantes.set([]);
      return;
    }
    const data = await this.api.get<Estudiante[]>(
      `/postgres/estudiantes?seccionId=${seccionId}`,
    );
    this.tutorEstudiantes.set(Array.isArray(data) ? data : []);
  }

  private async cargarAsistenciasHistorial(): Promise<void> {
    const [secciones] = await Promise.all([
      this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones'),
      this.cargarFechasAsistencia(),
    ]);
    this.secciones.set(Array.isArray(secciones) ? secciones : []);
  }

  private async cargarFechasAsistencia(): Promise<void> {
    const seccionId = this.asisSeccionId();
    const query = seccionId ? `?seccionId=${seccionId}` : '';
    const data = await this.api.get<FechaAsistencia[]>(
      `/postgres/asistencias/fechas${query}`,
    );
    this.asisFechas.set(Array.isArray(data) ? data : []);
  }

  private async cargarCursoAsistencia(query: ParamMap): Promise<void> {
    const nivel = query.get('nivel') || '';
    const grado = query.get('grado') || '';
    const letra = query.get('seccion') || '';
    if (!nivel || !grado || !letra) {
      this.cursoAsistencia.set(null);
      this.asisEstudiantes.set([]);
      this.asisEstados.set({});
      this.asisHoyRegistrada.set(0);
      return;
    }
    this.cursoAsistencia.set({ nivel, grado, letra });
    await this.cargarCursoActual();
  }

  private async cargarCursoActual(): Promise<void> {
    const curso = this.cursoAsistencia();
    if (!curso) return;
    const filtros = `nivel=${encodeURIComponent(curso.nivel)}&grado=${encodeURIComponent(curso.grado)}&seccion=${encodeURIComponent(curso.letra)}`;
    const [estudiantes, asistencias] = await Promise.all([
      this.api.get<Estudiante[]>(`/postgres/estudiantes?${filtros}`),
      this.api
        .get<AsistenciaApi[]>(`/postgres/asistencias?fecha=${this.hoy()}&${filtros}`)
        .catch(() => []),
    ]);
    const estados: Record<number, string> = {};
    for (const estudiante of estudiantes) estados[estudiante.id] = 'Asistió';
    for (const asistencia of asistencias) {
      estados[Number(asistencia.estudiante_id)] = asistencia.estado;
    }
    this.asisEstudiantes.set(Array.isArray(estudiantes) ? estudiantes : []);
    this.asisEstados.set(estados);
    this.asisHoyRegistrada.set(asistencias.length);
    this.asisModo.set(false);
  }

  private async cargarIncidenciasEstudiantes(): Promise<void> {
    if (!this.secciones().length) {
      this.secciones.set(
        await this.api.get<SeccionDocente[]>('/postgres/docentes/me/secciones'),
      );
    }
    const listas = await Promise.all(
      this.secciones().map((seccion) =>
        this.api
          .get<Estudiante[]>(`/postgres/estudiantes?seccionId=${seccion.seccion_id}`)
          .catch(() => []),
      ),
    );
    const vistos = new Set<number>();
    const estudiantes: Estudiante[] = [];
    for (const lista of listas) {
      for (const estudiante of lista) {
        if (vistos.has(estudiante.id)) continue;
        vistos.add(estudiante.id);
        estudiantes.push(estudiante);
      }
    }
    this.estudiantesInc.set(estudiantes);
  }

  private hoy(): string {
    const ahora = new Date();
    const offset = ahora.getTimezoneOffset();
    const local = new Date(ahora.getTime() - offset * 60 * 1000);
    return local.toISOString().slice(0, 10);
  }

  private isoFecha(fecha: Date): string {
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(
      fecha.getDate(),
    ).padStart(2, '0')}`;
  }

  private isoDe(valor: string): string {
    return String(valor).slice(0, 10);
  }

  private parseFecha(valor: string): Date {
    const [anio, mes, dia] = String(valor).slice(0, 10).split('-').map(Number);
    return new Date(anio, (mes || 1) - 1, dia || 1, 12);
  }

  private lunesDe(fecha: Date): Date {
    const copia = new Date(fecha);
    copia.setHours(0, 0, 0, 0);
    copia.setDate(copia.getDate() - ((copia.getDay() + 6) % 7));
    return copia;
  }

  private async ejecutar(accion: () => Promise<void>): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await accion();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudo completar la solicitud.';
  }
}
