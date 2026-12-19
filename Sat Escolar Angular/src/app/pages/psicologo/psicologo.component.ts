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
import { combineLatest } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface Seccion {
  id: number;
  nivel?: string;
  grado?: string;
  letra?: string;
  nombre?: string;
  dia_tutoria?: number | null;
  tutor_nombres?: string;
  tutor_apellidos?: string;
  total_estudiantes?: number;
}

interface Dashboard {
  secciones?: Seccion[];
  totalEstudiantes?: number;
  totalFormularios?: number;
  totalSecciones?: number;
  totalAlertas?: number;
}

interface NovedadPanel {
  clave: string;
  id: number;
  tipo?: string;
  titulo?: string;
  mensaje?: string;
  leida?: boolean;
  created_at?: string;
  fuente?: string;
  estudiante_id?: number | null;
  origen?: string;
  ruta?: string | null;
  query?: Record<string, string | number | null> | null;
}

interface IncidenciaBandeja {
  id: number;
  estudiante_id?: number;
  estudiante?: string;
  seccion?: string;
  tipo?: string;
  tipo_label?: string;
  descripcion?: string;
  observacion?: string | null;
  fecha?: string;
  registrado_por?: string | null;
  carpeta: string;
  carpeta_etiqueta?: string;
  carpeta_grupo?: string;
  derivacion_id?: number | null;
  derivacion_estado?: string | null;
  derivacion_motivo?: string | null;
  derivacion_informe?: string | null;
  fecha_derivacion?: string | null;
}

interface CarpetaIncidencias {
  clave: string;
  etiqueta: string;
  grupo: string;
  total: number;
  pendientes: number;
}

interface Alerta {
  id: number;
  tipo?: string;
  nivel?: string;
  mensaje?: string;
  estado?: string;
  creada_en?: string;
  atendida_en?: string;
  motivos?: unknown;
  puntaje_global?: number;
  estudiante_id?: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  seccion?: string;
  grado?: string;
  letra?: string;
}

interface AlertasRespuesta {
  alertas?: Alerta[];
  pendientes?: number;
}

interface PreguntaFormulario {
  id: number;
  pregunta?: string;
  tipo?: string;
  opciones?: string[];
}

interface Formulario {
  id: number;
  titulo?: string;
  descripcion?: string;
  nivel?: string;
  grado?: string | null;
  seccion?: string | null;
  activo?: boolean;
  es_validado?: boolean;
  created_at?: string;
  preguntas?: PreguntaFormulario[];
}

interface PreguntaDraft {
  pregunta: string;
  tipo: 'cerrada' | 'abierta' | 'likert';
  opciones: string;
}

interface RespuestaResumen {
  formulario_id?: number;
  estudiante_id?: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  fecha_respuesta?: string;
  created_at?: string;
  puntaje_promedio?: number;
  puntaje_total?: number;
  nivel_puntaje?: string;
}

interface RespuestaItem {
  pregunta?: string;
  respuesta?: string;
  tipo?: string;
  puntaje_riesgo?: number | null;
  opcion_texto?: string;
}

interface DetalleRespuesta {
  formulario_titulo?: string;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  fecha_respuesta?: string;
  respuestas?: RespuestaItem[];
  evaluacion?: {
    nivel?: string;
    puntaje?: number;
    recomendacion?: string;
    [key: string]: unknown;
  } | null;
}

interface TestValidado {
  codigo: string;
  nombre?: string;
  descripcion?: string;
  autor?: string;
  num_preguntas?: number;
  tiempo?: string;
  validacion?: string;
  puntaje_max?: number;
  tipo?: string;
}

interface ChatConversacion {
  tipo: 'estudiante' | 'docente' | string;
  participante_id: number;
  seccion?: string;
  nivel_educativo?: string;
  grado?: string;
  letra?: string;
  no_leidos?: number;
  ultimo_mensaje?: string;
  ultimo_contenido?: string;
}

interface ChatMensajesRespuesta {
  tipo?: string;
  etiqueta?: string;
  mensajes?: ChatMensaje[];
}

interface ChatMensaje {
  id: number;
  remitente?: string;
  contenido?: string;
  creado_en?: string;
}

interface CasoSeguimiento {
  caso_id?: number;
  estado?: string;
  estado_etiqueta?: string;
  nivel_prioridad?: string;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  psicologo_nombres?: string;
  psicologo_apellidos?: string;
  estudiante_id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  seccion?: string;
  grado?: string;
  letra?: string;
}

interface Intervencion {
  id: number;
  tipo_intervencion?: string;
  descripcion?: string;
  acuerdos?: string;
  fecha_intervencion?: string;
  proxima_fecha?: string;
  estado_emocional?: string;
  psicologo_nombres?: string;
  psicologo_apellidos?: string;
}

interface HistorialSeguimiento {
  estudiante?: {
    id?: number;
    nombres?: string;
    apellidos?: string;
    correo?: string;
    nivel?: string;
    grado?: string;
    letra?: string;
    seccion?: string;
  } | null;
  caso?: {
    id?: number;
    estado?: string;
    estado_etiqueta?: string;
    nivel_prioridad?: string;
    fecha_creacion?: string;
    fecha_actualizacion?: string;
    psicologo_nombres?: string;
    psicologo_apellidos?: string;
  } | null;
  seguimiento_activo?: boolean;
  historial?: Intervencion[];
}

interface Derivacion {
  id: number;
  estudiante_id?: number;
  nombres?: string;
  apellidos?: string;
  estudiante_correo?: string;
  grado?: string;
  letra?: string;
  nivel?: string;
  destino?: string;
  estado?: string;
  motivo?: string;
  informe?: string;
  fecha_derivacion?: string;
  atendida_en?: string;
  origen_correo?: string;
  origen_rol?: string;
  origen_nombre?: string;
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
  nivel_riesgo?: string;
  estado_caso?: string;
}

interface Prediccion {
  id?: number;
  nivel_riesgo_predicho?: string;
  confianza?: number;
  modelo?: string;
  resumen?: string;
  rasgos_adolescente?: string;
  created_at?: string;
  comportamientos_predichos?: {
    comportamiento?: string;
    probabilidad?: string;
    horizonte?: string;
    justificacion?: string;
  }[];
  factores_contribuyentes?: {
    factor?: string;
    impacto?: string;
    descripcion?: string;
  }[];
  recomendaciones?: {
    accion?: string;
    prioridad?: string;
    responsable?: string;
    plazo?: string;
  }[];
  tendencia_principal?: {
    rama?: string;
    confianza?: number;
    justificacion?: string;
  } | null;
  tendencias?: Record<string, number> | null;
}

interface PrediccionRespuesta {
  prediccion?: Prediccion;
}

interface Documento {
  id: number;
  tipo?: string;
  tipo_label?: string;
  correlativo?: number;
  fecha_registro?: string;
  estudiante_id?: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  grado?: string;
  letra?: string;
  nivel?: string;
  origen?: string;
}

interface FormatoExpediente {
  id: number;
  tipo?: string;
  correlativo?: number;
  fecha_registro?: string;
  estado?: string;
  archivo_nombre?: string;
  archivo_tipo?: string;
}

interface HistorialExpediente {
  perfil?: {
    dni?: string;
    fecha_nacimiento?: string;
    direccion?: string;
    telefono?: string;
    con_quien_vive?: string;
    antecedentes?: string | null;
    apoderado_nombre?: string;
    apoderado_telefono?: string;
    nee?: string;
  } | null;
  perfil_completado?: boolean;
  estudiante?: Estudiante | null;
  incidencias?: {
    id: number;
    fecha_incidencia?: string;
    tipo?: string;
    descripcion?: string;
    observacion?: string;
  }[];
  derivaciones?: Derivacion[];
}

interface IncidenteReporte {
  id: number;
  descripcion?: string;
  estado?: string;
  leido?: boolean;
  fecha?: string;
  seccion?: string;
  nombre_archivo?: string;
  foto_base64?: string;
}

interface IncidenciaCreada {
  tipo: string;
  descripcion: string;
  observacion: string;
  derivarA: string;
  motivo: string;
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

@Component({
  selector: 'app-psicologo',
  imports: [FormsModule, RouterLink],
  templateUrl: './psicologo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PsicologoComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly section = signal('ps-inicio');
  readonly loading = signal(true);
  readonly cargando = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly dashboard = signal<Dashboard | null>(null);
  readonly notificaciones = signal<NovedadPanel[]>([]);
  readonly notificacionesNoLeidas = signal(0);
  readonly cargandoNotificaciones = signal(false);
  readonly alertas = signal<Alerta[]>([]);
  readonly alertasHistorial = signal<Alerta[]>([]);
  readonly alertaResaltada = signal<number | null>(null);
  // Inicio: mismas listas recortadas que el panel derecho, con Ver más / Ver menos.
  readonly limiteInicio = 5;
  readonly verTodasNotificaciones = signal(false);
  readonly verTodasAlertas = signal(false);
  readonly notificacionesInicio = computed(() =>
    this.verTodasNotificaciones() ? this.notificaciones() : this.notificaciones().slice(0, this.limiteInicio),
  );
  readonly alertasInicio = computed(() =>
    this.verTodasAlertas() ? this.alertas() : this.alertas().slice(0, this.limiteInicio),
  );
  readonly mostrarHistorial = signal(false);
  readonly secciones = signal<Seccion[]>([]);
  readonly estudiantes = signal<Estudiante[]>([]);

  readonly formularios = signal<Formulario[]>([]);
  readonly respuestas = signal<RespuestaResumen[]>([]);
  readonly formularioSeleccionado = signal<Formulario | null>(null);
  readonly respuestasFormulario = signal<RespuestaResumen[]>([]);
  readonly respuestaDetalle = signal<DetalleRespuesta | null>(null);

  readonly tests = signal<TestValidado[]>([]);
  readonly testSeleccionado = signal<TestValidado | null>(null);

  readonly conversaciones = signal<ChatConversacion[]>([]);
  readonly conversacion = signal<ChatConversacion | null>(null);
  readonly mensajes = signal<ChatMensaje[]>([]);

  readonly casos = signal<CasoSeguimiento[]>([]);
  readonly segVista = signal<'lista' | 'nuevo' | 'detalle'>('lista');
  readonly segSeccion = signal<Seccion | null>(null);
  readonly segDetalle = signal<HistorialSeguimiento | null>(null);

  readonly derivaciones = signal<Derivacion[]>([]);

  readonly prediccion = signal<Prediccion | null>(null);
  readonly prediccionHistorial = signal<Prediccion[]>([]);
  readonly predSeccionId = signal<number | null>(null);
  readonly predEstudianteId = signal<number | null>(null);

  readonly documentos = signal<Documento[]>([]);
  readonly docFecha = signal(this.hoy());

  readonly incidentes = signal<IncidenteReporte[]>([]);
  readonly incVista = signal<'mias' | 'todas' | 'anonimos'>('mias');
  readonly incBandeja = signal<IncidenciaBandeja[]>([]);
  readonly incCarpetas = signal<CarpetaIncidencias[]>([]);
  readonly incCarpeta = signal<string | null>(null);
  readonly incSeleccion = signal<IncidenciaBandeja | null>(null);
  readonly incMostrarFormulario = signal(false);
  readonly cargandoBandeja = signal(false);
  readonly incBandejaFiltrada = computed(() => {
    const carpeta = this.incCarpeta();
    const lista = this.incBandeja();
    return carpeta ? lista.filter((item) => item.carpeta === carpeta) : lista;
  });
  readonly incPendientes = computed(
    () => this.incBandeja().filter((item) => item.derivacion_estado === 'pendiente').length,
  );
  readonly incAnonimosNuevos = computed(() => this.incidentes().filter((item) => !item.leido).length);
  readonly incidenteDetalle = signal<IncidenteReporte | null>(null);
  readonly incBusqueda = signal('');
  readonly incEstudiante = signal<Estudiante | null>(null);

  readonly expBusqueda = signal('');
  readonly expEstudiante = signal<Estudiante | null>(null);
  readonly expHistorial = signal<HistorialExpediente | null>(null);
  readonly expFormatos = signal<FormatoExpediente[]>([]);
  readonly expGrado = signal<string | null>(null);
  readonly expSeccionId = signal<number | null>(null);
  readonly expSeccion = computed(() => {
    const id = this.expSeccionId();
    return id ? this.secciones().find((seccion) => seccion.id === id) ?? null : null;
  });

  readonly grados = computed(() => {
    const values = this.secciones()
      .map((seccion) => seccion.grado)
      .filter((grado): grado is string => Boolean(grado));
    return [...new Set(values)];
  });

  readonly gradosExpediente = computed(() => {
    const orden = ['1ro', '2do', '3ro', '4to', '5to'];
    const values = this.secciones()
      .map((seccion) => seccion.grado)
      .filter((grado): grado is string => Boolean(grado));
    return [...new Set(values)].sort((a, b) => {
      const ia = orden.indexOf(a);
      const ib = orden.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  });

  readonly seccionesExpediente = computed(() => {
    const grado = this.expGrado();
    if (!grado) return [];
    return this.secciones().filter((seccion) => seccion.grado === grado);
  });

  readonly estudiantesDeSeccion = computed(() => {
    const seccion = this.segSeccion();
    if (!seccion) return [];
    return this.estudiantes().filter((estudiante) => estudiante.seccion_id === seccion.id);
  });

  readonly estudiantesPrediccion = computed(() => {
    const seccionId = this.predSeccionId();
    if (!seccionId) return [];
    return this.estudiantes().filter((estudiante) => estudiante.seccion_id === seccionId);
  });

  readonly estudiantesExpediente = computed(() => {
    const query = this.expBusqueda().trim().toLowerCase();
    const seccionId = this.expSeccionId();
    const grado = this.expGrado();
    let lista = this.estudiantes();

    if (seccionId) {
      lista = lista.filter((estudiante) => estudiante.seccion_id === seccionId);
    } else if (grado) {
      const ids = new Set(
        this.secciones()
          .filter((seccion) => seccion.grado === grado)
          .map((seccion) => seccion.id),
      );
      lista = lista.filter(
        (estudiante) => estudiante.seccion_id !== undefined && ids.has(estudiante.seccion_id),
      );
    }

    if (query) {
      lista = lista.filter((estudiante) =>
        `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.toLowerCase().includes(query),
      );
    }

    return lista.slice(0, query || grado ? 60 : 12);
  });

  readonly sugerenciasIncidencia = computed(() => {
    if (this.incEstudiante()) return [];
    const query = this.incBusqueda().trim().toLowerCase();
    if (query.length < 2) return [];
    return this.estudiantes()
      .filter((estudiante) =>
        `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.toLowerCase().includes(query),
      )
      .slice(0, 8);
  });

  formulario = { titulo: '', grado: '', seccion: '', descripcion: '' };
  nuevaPregunta: PreguntaDraft = { pregunta: '', tipo: 'cerrada', opciones: '' };
  preguntas: PreguntaDraft[] = [];

  testGrado = '';
  testSeccion = '';

  respuestaChat = '';

  seguimiento = {
    estado: 'abierto',
    prioridad: 'media',
    tipo: 'Entrevista',
    descripcion: '',
    acuerdos: '',
    proximaFecha: '',
  };

  prediccionRasgos = '';

  incidencia: IncidenciaCreada = {
    tipo: '',
    descripcion: '',
    observacion: '',
    derivarA: '',
    motivo: '',
  };

  readonly tiposIncidencia = [
    { value: 'tardanza_reiterada', label: 'Tardanza reiterada' },
    { value: 'falta_injustificada', label: 'Falta injustificada' },
    { value: 'agresion', label: 'Agresión' },
    { value: 'vandalismo', label: 'Vandalismo' },
    { value: 'consumo_sospecha', label: 'Consumo sospecha' },
    { value: 'desinteres', label: 'Desinterés' },
    { value: 'otro', label: 'Otro' },
  ];

  readonly dias = DIAS;

  ngOnInit(): void {
    let seccionCargada: string | null = null;
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params]) => {
        const section = params.get('section') || 'ps-inicio';
        if (section === seccionCargada) {
          // Misma pantalla, otro enlace directo (p. ej. desde el panel lateral).
          void this.aplicarEnlaceDirecto(section);
          return;
        }
        seccionCargada = section;
        this.section.set(section);
        this.error.set('');
        this.notice.set('');
        void this.cargarSeccion(section).then(() => this.aplicarEnlaceDirecto(section));
      });
  }

  // ── Enlaces directos (?alerta=, ?estudiante=, ?seccion=) ───────────────
  private async aplicarEnlaceDirecto(section: string): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const numero = (clave: string) => Number(params.get(clave)) || null;
    switch (section) {
      case 'ps-alertas': {
        const id = numero('alerta');
        this.alertaResaltada.set(id);
        if (id) this.desplazarA(`alerta-${id}`);
        break;
      }
      case 'ps-expediente': {
        const estudianteId = numero('estudiante');
        const seccionId = numero('seccion');
        if (estudianteId) {
          const estudiante =
            this.estudiantes().find((item) => Number(item.id) === estudianteId) ?? null;
          if (estudiante) {
            this.seleccionarExpediente(estudiante);
            await this.cargarExpediente();
          }
        } else if (seccionId) {
          const seccion = this.secciones().find((item) => Number(item.id) === seccionId);
          if (seccion) {
            this.expGrado.set(seccion.grado ?? null);
            this.expSeccionId.set(seccion.id);
            this.expEstudiante.set(null);
            this.expHistorial.set(null);
            this.expBusqueda.set('');
          }
        }
        break;
      }
      case 'ps-seguimiento': {
        const estudianteId = numero('estudiante');
        if (estudianteId) {
          const estudiante =
            this.estudiantes().find((item) => Number(item.id) === estudianteId) ??
            ({ id: estudianteId } as Estudiante);
          await this.abrirSeguimiento(estudiante);
        }
        break;
      }
      case 'ps-incidencias':
        if (this.incidenciasAbiertasCon !== this.route.snapshot.queryParamMap.keys
          .map((k) => `${k}=${this.route.snapshot.queryParamMap.get(k)}`).join('&')) {
          await this.abrirIncidencias();
        }
        break;
    }
  }

  private desplazarA(id: string): void {
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }

  irA(seccion: string, queryParams: Record<string, string | number | null | undefined> = {}): void {
    const limpios: Record<string, string | number> = {};
    for (const [clave, valor] of Object.entries(queryParams)) {
      if (valor !== null && valor !== undefined && valor !== '') limpios[clave] = valor;
    }
    void this.router.navigate(['/app/psicologo', seccion], { queryParams: limpios });
  }

  tituloSeccion(): string {
    const titulos: Record<string, string> = {
      'ps-inicio': 'Panel psicopedagógico',
      'ps-respuestas': 'Respuestas de cuestionarios',
      'ps-formularios': 'Formularios',
      'ps-tests-validados': 'Tests validados',
      'ps-alertas': 'Alertas de riesgo',
      'ps-chat': 'Chat anónimo',
      'ps-seguimiento': 'Seguimiento de casos',
      'ps-predicciones': 'Predicciones con IA',
      'ps-derivaciones': 'Derivaciones',
      'ps-expediente': 'Expediente del estudiante',
      'ps-documentacion': 'Documentación diaria',
      'ps-incidencias': 'Incidencias reportadas',
    };
    return titulos[this.section()] ?? 'Panel psicopedagógico';
  }

  subtituloSeccion(): string {
    const subtitulos: Record<string, string> = {
      'ps-inicio': 'Visión general de casos, sesiones y alertas.',
      'ps-respuestas': 'Revisa las respuestas de los cuestionarios aplicados.',
      'ps-formularios': 'Crea y administra los formularios de psicología.',
      'ps-tests-validados': 'Habilita tests breves con puntaje automático.',
      'ps-alertas': 'Atiende las alertas generadas por el motor de riesgo.',
      'ps-chat': 'Responde los mensajes anónimos de estudiantes y docentes.',
      'ps-seguimiento': 'Registra intervenciones y el estado de cada caso.',
      'ps-predicciones': 'Genera análisis predictivos con apoyo de IA.',
      'ps-derivaciones': 'Estudiantes derivados a psicología.',
      'ps-expediente': 'Historial, incidencias y documentos del estudiante.',
      'ps-documentacion': 'Respaldo diario de documentos generados.',
      'ps-incidencias': 'Incidencias derivadas a ti, agrupadas por quién las envió.',
    };
    return subtitulos[this.section()] ?? '';
  }

  nombreSeccion(seccion?: Seccion | null): string {
    if (!seccion) return '';
    return seccion.nombre || `${seccion.grado ?? ''} ${seccion.letra ?? ''}`.trim();
  }

  nombreEstudiante(estudiante?: Estudiante | null): string {
    if (!estudiante) return '';
    return `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.trim();
  }

  seccionEstudiante(estudiante?: Estudiante | null): string {
    if (!estudiante) return '';
    return (
      estudiante.seccion ||
      `${estudiante.grado ?? ''} ${estudiante.letra ?? ''}`.trim() ||
      'Sin sección'
    );
  }

  fecha(valor?: string, conHora = false): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor.slice(0, 16).replace('T', ' ');
    return fecha.toLocaleString('es-PE', conHora
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { dateStyle: 'medium' });
  }

  tipoNotificacion(tipo?: string): string {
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

  nivelClase(nivel?: string): string {
    const valor = String(nivel ?? '').toLowerCase();
    if (valor.includes('alto') || valor.includes('crítica') || valor.includes('critica')) return 'alto';
    if (valor.includes('medio') || valor.includes('moderado') || valor.includes('alta')) return 'medio';
    return 'bajo';
  }

  motivoAlerta(alerta: Alerta): string {
    let motivos = alerta.motivos;
    if (typeof motivos === 'string') {
      try {
        motivos = JSON.parse(motivos);
      } catch {
        motivos = [];
      }
    }
    if (Array.isArray(motivos) && motivos.length) {
      return `${alerta.tipo ? alerta.tipo + ': ' : ''}${String(motivos[0])}`;
    }
    return alerta.mensaje || alerta.tipo || 'Alerta de riesgo';
  }

  gradoSeccion(seccion?: Seccion | null): string {
    if (!seccion) return '';
    return `${seccion.grado ?? ''} ${seccion.letra ?? ''}`.trim();
  }

  seccionesDelGrado(grado: string): Seccion[] {
    return this.secciones().filter((seccion) => seccion.grado === grado);
  }

  respuestaNivel(respuesta: RespuestaResumen): string {
    return respuesta.nivel_puntaje || 'Bajo';
  }

  respuestaPuntaje(respuesta: RespuestaResumen): number {
    return Number(respuesta.puntaje_promedio ?? respuesta.puntaje_total ?? 0);
  }

  nivelPrediccion(prediccion: Prediccion | null): string {
    return prediccion?.nivel_riesgo_predicho || 'Medio';
  }

  ramaPrediccion(prediccion: Prediccion | null): string {
    const rama = prediccion?.tendencia_principal?.rama ?? '';
    const etiquetas: Record<string, string> = {
      alcoholismo: 'Alcoholismo',
      drogadiccion: 'Drogadicción',
      violencia_familiar: 'Violencia familiar',
      vandalismo: 'Vandalismo',
      sin_senal_clara: 'Sin señal clara',
      'sin_señal_clara': 'Sin señal clara',
    };
    return etiquetas[rama] ?? rama;
  }

  tendencias(prediccion: Prediccion | null): { label: string; value: number }[] {
    const data = prediccion?.tendencias;
    if (!data) return [];
    return Object.entries({
      alcohol: 'Alcohol',
      droga: 'Droga',
      violencia_familiar: 'Violencia familiar',
      vandalismo: 'Vandalismo',
    }).map(([key, label]) => ({ label, value: Number(data[key] ?? 0) }));
  }

  async atenderAlerta(alerta: Alerta): Promise<void> {
    await this.ejecutar(async () => {
      await this.api.post(`/postgres/psicologia/alertas/${alerta.id}/atender`, {});
      this.notice.set('Alerta atendida.');
      await Promise.all([this.cargarAlertas(), this.cargarDashboard()]);
    });
  }

  async toggleHistorial(): Promise<void> {
    const abrir = !this.mostrarHistorial();
    this.mostrarHistorial.set(abrir);
    if (abrir && !this.alertasHistorial().length) {
      try {
        const data = await this.api.get<AlertasRespuesta>(
          '/postgres/psicologia/alertas?estado=atendida',
        );
        this.alertasHistorial.set(Array.isArray(data.alertas) ? data.alertas : []);
      } catch (error) {
        this.error.set(this.mensajeError(error));
      }
    }
  }

  agregarPregunta(): void {
    const pregunta = this.nuevaPregunta.pregunta.trim();
    if (!pregunta) {
      this.error.set('Escribe la pregunta.');
      return;
    }
    if (this.nuevaPregunta.tipo === 'cerrada') {
      const opciones = this.nuevaPregunta.opciones
        .split('|')
        .map((opcion) => opcion.trim())
        .filter(Boolean);
      if (opciones.length < 2) {
        this.error.set('Las preguntas cerradas necesitan al menos 2 opciones separadas por "|".');
        return;
      }
    }
    this.error.set('');
    this.preguntas = [
      ...this.preguntas,
      { ...this.nuevaPregunta, pregunta },
    ];
    this.nuevaPregunta = { pregunta: '', tipo: 'cerrada', opciones: '' };
  }

  quitarPregunta(index: number): void {
    this.preguntas = this.preguntas.filter((_, posicion) => posicion !== index);
  }

  async guardarFormulario(): Promise<void> {
    if (!this.formulario.titulo.trim()) {
      this.error.set('Escribe un título.');
      return;
    }
    if (!this.preguntas.length) {
      this.error.set('Agrega al menos una pregunta.');
      return;
    }
    await this.ejecutar(async () => {
      const preguntas = this.preguntas.map((pregunta) => ({
        pregunta: pregunta.pregunta,
        tipo: pregunta.tipo,
        opciones:
          pregunta.tipo === 'cerrada'
            ? pregunta.opciones
                .split('|')
                .map((opcion) => opcion.trim())
                .filter(Boolean)
            : pregunta.tipo === 'likert'
              ? ['1', '2', '3', '4', '5']
              : [],
      }));
      await this.api.post('/postgres/formularios-psicologicos', {
        titulo: this.formulario.titulo.trim(),
        descripcion: this.formulario.descripcion.trim() || null,
        nivel: 'Secundaria',
        grado: this.formulario.grado || null,
        seccion: this.formulario.seccion || null,
        preguntas,
      });
      this.notice.set('Formulario creado.');
      this.formulario = { titulo: '', grado: '', seccion: '', descripcion: '' };
      this.preguntas = [];
      await this.cargarFormularios();
    });
  }

  async eliminarFormulario(formulario: Formulario): Promise<void> {
    if (!window.confirm(`¿Eliminar el formulario "${formulario.titulo ?? ''}"?`)) return;
    await this.ejecutar(async () => {
      await this.api.delete(`/postgres/formularios-psicologicos/${formulario.id}`);
      this.notice.set('Formulario eliminado.');
      await this.cargarFormularios();
    });
  }

  async abrirRespuestas(formulario: Formulario): Promise<void> {
    this.formularioSeleccionado.set(formulario);
    this.respuestaDetalle.set(null);
    this.respuestasFormulario.set(
      this.respuestas().filter((respuesta) => respuesta.formulario_id === formulario.id),
    );
  }

  volverRespuestas(): void {
    this.formularioSeleccionado.set(null);
    this.respuestasFormulario.set([]);
    this.respuestaDetalle.set(null);
  }

  async verRespuesta(respuesta: RespuestaResumen): Promise<void> {
    const formulario = this.formularioSeleccionado();
    if (!formulario || !respuesta.estudiante_id) return;
    try {
      this.cargando.set(true);
      const data = await this.api.get<DetalleRespuesta>(
        `/postgres/psicologia/formularios/${formulario.id}/estudiantes/${respuesta.estudiante_id}/respuestas`,
      );
      this.respuestaDetalle.set(data);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  volverDetalleRespuesta(): void {
    this.respuestaDetalle.set(null);
  }

  seleccionarTest(test: TestValidado): void {
    this.testSeleccionado.set(test);
    this.testGrado = '';
    this.testSeccion = '';
  }

  cerrarTest(): void {
    this.testSeleccionado.set(null);
  }

  async habilitarTest(): Promise<void> {
    const test = this.testSeleccionado();
    if (!test) return;
    if (!this.testGrado || !this.testSeccion) {
      this.error.set('Selecciona grado y sección.');
      return;
    }
    await this.ejecutar(async () => {
      const data = await this.api.post<{ mensaje?: string }>(
        '/postgres/psicologia/tests-validados/habilitar',
        { codigo: test.codigo, grado: this.testGrado, seccion: this.testSeccion },
      );
      this.notice.set(data.mensaje || `Test ${test.codigo} habilitado.`);
      this.testSeleccionado.set(null);
      await Promise.all([this.cargarFormularios(), this.cargarTests()]);
    });
  }

  async abrirConversacion(conversacion: ChatConversacion): Promise<void> {
    this.conversacion.set(conversacion);
    this.mensajes.set([]);
    this.respuestaChat = '';
    try {
      this.cargando.set(true);
      const data = await this.api.get<ChatMensajesRespuesta>(
        `/postgres/psicologia/mensajes/${conversacion.tipo}/${conversacion.participante_id}`,
      );
      this.mensajes.set(Array.isArray(data.mensajes) ? data.mensajes : []);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  cerrarConversacion(): void {
    this.conversacion.set(null);
    this.mensajes.set([]);
  }

  async responderChat(): Promise<void> {
    const conversacion = this.conversacion();
    const contenido = this.respuestaChat.trim();
    if (!conversacion || !contenido) return;
    await this.ejecutar(async () => {
      await this.api.post(
        `/postgres/psicologia/mensajes/${conversacion.tipo}/${conversacion.participante_id}/responder`,
        { contenido },
      );
      this.respuestaChat = '';
      await this.abrirConversacion(conversacion);
    });
  }

  nuevoSeguimiento(): void {
    this.segVista.set('nuevo');
    this.segSeccion.set(null);
    this.segDetalle.set(null);
  }

  volverCasos(): void {
    this.segVista.set('lista');
    this.segSeccion.set(null);
    this.segDetalle.set(null);
    void this.cargarCasos();
  }

  seleccionarSeccionSeguimiento(seccion: Seccion): void {
    this.segSeccion.set(seccion);
  }

  async abrirSeguimiento(estudiante: Estudiante): Promise<void> {
    this.segVista.set('detalle');
    this.segDetalle.set(null);
    try {
      this.cargando.set(true);
      const data = await this.api.get<HistorialSeguimiento>(
        `/estudiantes/${estudiante.id}/seguimiento`,
      );
      this.segDetalle.set(data);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  async verDetalleCaso(caso: CasoSeguimiento): Promise<void> {
    const estudiante = this.estudiantes().find((item) => item.id === caso.estudiante_id) ?? {
      id: caso.estudiante_id,
      nombres: caso.nombres,
      apellidos: caso.apellidos,
      correo: caso.correo,
      grado: caso.grado,
      letra: caso.letra,
      seccion: caso.seccion,
    };
    await this.abrirSeguimiento(estudiante);
  }

  async registrarSeguimiento(): Promise<void> {
    const estudiante = this.segDetalle()?.estudiante;
    const objetivo = this.segVista() === 'nuevo' ? null : estudiante;
    const estudianteId = this.segVista() === 'nuevo'
      ? this.segEstudianteSeleccionado()?.id
      : objetivo?.id;
    if (!estudianteId) {
      this.error.set('Selecciona un estudiante.');
      return;
    }
    if (!this.seguimiento.descripcion.trim()) {
      this.error.set('Describe la intervención.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/estudiantes/seguimiento', {
        estudianteId,
        estado: this.seguimiento.estado,
        nivelPrioridad: this.seguimiento.prioridad,
        tipoIntervencion: this.seguimiento.tipo,
        descripcion: this.seguimiento.descripcion.trim(),
        acuerdos: this.seguimiento.acuerdos.trim() || null,
        proximaFecha: this.seguimiento.proximaFecha || null,
      });
      this.notice.set('Seguimiento registrado.');
      this.seguimiento = {
        estado: 'abierto',
        prioridad: 'media',
        tipo: 'Entrevista',
        descripcion: '',
        acuerdos: '',
        proximaFecha: '',
      };
      const id = estudianteId;
      const est = this.estudiantes().find((item) => item.id === id) ?? null;
      if (est) {
        await this.abrirSeguimiento(est);
      } else {
        await this.cargarCasos();
        this.segVista.set('lista');
      }
    });
  }

  segEstudianteSeleccionado = signal<Estudiante | null>(null);

  seleccionarEstudianteSeguimiento(estudiante: Estudiante): void {
    this.segEstudianteSeleccionado.set(estudiante);
  }

  async cambiarEstadoCaso(estado: 'abierto' | 'en_seguimiento' | 'cerrado'): Promise<void> {
    const detalle = this.segDetalle();
    const estudianteId = detalle?.estudiante?.id;
    if (!estudianteId) return;
    const observacion = window.prompt('Observación del cambio de estado (mínimo 10 caracteres):');
    if (!observacion) return;
    await this.ejecutar(async () => {
      await this.api.put(`/estudiantes/${estudianteId}/seguimiento/estado`, {
        estado,
        observacion,
      });
      this.notice.set('Estado del caso actualizado.');
      await this.abrirSeguimiento({
        id: estudianteId,
        nombres: detalle?.estudiante?.nombres,
        apellidos: detalle?.estudiante?.apellidos,
      });
    });
  }

  async cerrarCaso(): Promise<void> {
    const detalle = this.segDetalle();
    const estudianteId = detalle?.estudiante?.id;
    if (!estudianteId) return;
    if (!window.confirm('¿Cerrar este caso de seguimiento?')) return;
    await this.ejecutar(async () => {
      await this.api.post(`/estudiantes/${estudianteId}/seguimiento/cerrar`, {});
      this.notice.set('Caso cerrado.');
      await this.abrirSeguimiento({
        id: estudianteId,
        nombres: detalle?.estudiante?.nombres,
        apellidos: detalle?.estudiante?.apellidos,
      });
    });
  }

  async atenderDerivacion(derivacion: Derivacion): Promise<void> {
    await this.ejecutar(async () => {
      await this.api.post(`/postgres/derivaciones/${derivacion.id}/atender`, {});
      this.notice.set('Derivación atendida.');
      await this.cargarDerivaciones();
    });
  }

  async generarPrediccion(): Promise<void> {
    const estudianteId = this.predEstudianteId();
    if (!estudianteId) {
      this.error.set('Selecciona un estudiante.');
      return;
    }
    await this.ejecutar(async () => {
      this.prediccion.set(null);
      const rasgos = this.prediccionRasgos.trim();
      const data = await this.api.post<PrediccionRespuesta>(
        `/postgres/psicologia/predicciones/estudiantes/${estudianteId}`,
        rasgos ? { rasgos } : {},
      );
      this.prediccion.set(data.prediccion ?? null);
      this.prediccionRasgos = '';
      await this.cargarHistorialPredicciones(estudianteId);
    });
  }

  async cargarHistorialPredicciones(estudianteId = this.predEstudianteId()): Promise<void> {
    if (!estudianteId) return;
    try {
      const data = await this.api.get<Prediccion[]>(
        `/postgres/psicologia/predicciones/estudiantes/${estudianteId}?limite=10`,
      );
      this.prediccionHistorial.set(Array.isArray(data) ? data : []);
    } catch {
      this.prediccionHistorial.set([]);
    }
  }

  onPredSeccionChange(): void {
    this.predEstudianteId.set(null);
    this.prediccion.set(null);
    this.prediccionHistorial.set([]);
  }

  onPredEstudianteChange(): void {
    this.prediccion.set(null);
    if (this.predEstudianteId()) {
      void this.cargarHistorialPredicciones(this.predEstudianteId() ?? undefined);
    } else {
      this.prediccionHistorial.set([]);
    }
  }

  seleccionarExpediente(estudiante: Estudiante): void {
    this.expEstudiante.set(estudiante);
    this.expBusqueda.set(this.nombreEstudiante(estudiante));
  }

  seleccionarGradoExpediente(grado: string): void {
    if (this.expGrado() === grado) {
      this.limpiarFiltroExpediente();
      return;
    }
    this.expGrado.set(grado);
    this.expSeccionId.set(null);
    this.expEstudiante.set(null);
    this.expBusqueda.set('');
  }

  seleccionarSeccionExpediente(seccion: Seccion): void {
    if (this.expSeccionId() === seccion.id) {
      this.expSeccionId.set(null);
      this.expEstudiante.set(null);
      this.expBusqueda.set('');
      return;
    }
    this.expSeccionId.set(seccion.id);
    this.expEstudiante.set(null);
    this.expBusqueda.set('');
  }

  limpiarFiltroExpediente(): void {
    this.expGrado.set(null);
    this.expSeccionId.set(null);
    this.expEstudiante.set(null);
    this.expBusqueda.set('');
  }

  etiquetaGrado(grado: string): string {
    const etiquetas: Record<string, string> = {
      '1ro': '1er año',
      '2do': '2do año',
      '3ro': '3er año',
      '4to': '4to año',
      '5to': '5to año',
    };
    return etiquetas[grado] ?? grado;
  }

  cantidadEstudiantesSeccion(seccion: Seccion): number {
    if (typeof seccion.total_estudiantes === 'number') return seccion.total_estudiantes;
    return this.estudiantes().filter((estudiante) => estudiante.seccion_id === seccion.id).length;
  }

  async cargarExpediente(): Promise<void> {
    const estudiante = this.expEstudiante();
    if (!estudiante) {
      this.error.set('Selecciona un estudiante.');
      return;
    }
    await this.ejecutar(async () => {
      this.expHistorial.set(null);
      this.expFormatos.set([]);
      const [historial, formatos] = await Promise.all([
        this.api.get<HistorialExpediente>(`/postgres/estudiantes/${estudiante.id}/historial`),
        this.api
          .get<FormatoExpediente[]>(`/postgres/expediente/${estudiante.id}/formatos`)
          .catch(() => []),
      ]);
      this.expHistorial.set(historial);
      this.expFormatos.set(Array.isArray(formatos) ? formatos : []);
    });
  }

  cerrarExpediente(): void {
    this.expEstudiante.set(null);
    this.expHistorial.set(null);
    this.expFormatos.set([]);
    this.expBusqueda.set('');
  }

  async cargarDocumentos(): Promise<void> {
    try {
      this.cargando.set(true);
      const data = await this.api.get<Documento[]>(
        `/postgres/psicologia/documentos?fecha=${encodeURIComponent(this.docFecha())}`,
      );
      this.documentos.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.documentos.set([]);
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  onDocumentoFechaChange(): void {
    void this.cargarDocumentos();
  }

  async cargarIncidentes(): Promise<void> {
    try {
      this.cargando.set(true);
      const data = await this.api.get<IncidenteReporte[]>('/estudiantes/incidentes');
      this.incidentes.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.incidentes.set([]);
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargando.set(false);
    }
  }

  onIncBusqueda(valor: string): void {
    this.incBusqueda.set(valor);
    if (this.incEstudiante()) this.incEstudiante.set(null);
  }

  seleccionarEstudianteIncidencia(estudiante: Estudiante): void {
    this.incEstudiante.set(estudiante);
    this.incBusqueda.set(this.nombreEstudiante(estudiante));
  }

  async crearIncidencia(): Promise<void> {
    const estudiante = this.incEstudiante();
    if (!estudiante || !this.incidencia.tipo || !this.incidencia.descripcion.trim()) {
      this.error.set('Selecciona el estudiante, el tipo y escribe la descripción.');
      return;
    }
    await this.ejecutar(async () => {
      await this.api.post('/postgres/incidencias', {
        estudiante_id: estudiante.id,
        tipo: this.incidencia.tipo,
        descripcion: this.incidencia.descripcion.trim(),
        observacion: this.incidencia.observacion.trim() || null,
        derivar_a: this.incidencia.derivarA || null,
        motivo_derivacion: this.incidencia.motivo.trim() || this.incidencia.descripcion.trim(),
        informe: this.incidencia.observacion.trim() || null,
      });
      this.notice.set('Incidencia registrada.');
      this.incEstudiante.set(null);
      this.incBusqueda.set('');
      this.incidencia = { tipo: '', descripcion: '', observacion: '', derivarA: '', motivo: '' };
      this.incMostrarFormulario.set(false);
      if (this.incVista() !== 'anonimos') await this.cargarBandeja(this.incVista() as 'mias' | 'todas');
    });
  }

  // ── Notificaciones del inicio ──────────────────────────────────────────
  async abrirNotificacion(item: NovedadPanel): Promise<void> {
    if (item.fuente === 'notificacion' && !item.leida) {
      this.notificaciones.update((lista) =>
        lista.map((n) => (n.clave === item.clave ? { ...n, leida: true } : n)),
      );
      this.notificacionesNoLeidas.update((total) => Math.max(0, total - 1));
      this.api.put(`/postgres/notificaciones/${item.id}/leida`, {}).catch(() => null);
    }
    const queryParams: Record<string, string | number> = {};
    for (const [clave, valor] of Object.entries(item.query ?? {})) {
      if (valor !== null && valor !== undefined && valor !== '') queryParams[clave] = valor;
    }
    await this.router.navigate([item.ruta || '/app/notificaciones'], { queryParams });
  }

  iconoNotificacion(item: NovedadPanel): string {
    const tipo = String(item.tipo || '');
    if (tipo === 'incidencia_derivada' || tipo === 'derivacion' || tipo === 'caso_derivado') return '↪';
    if (tipo.startsWith('incidencia')) return '!';
    if (tipo.startsWith('alerta')) return '⚠';
    if (tipo.startsWith('caso')) return '●';
    return '✉';
  }

  // ── Bandeja de incidencias ─────────────────────────────────────────────
  async cambiarVistaIncidencias(vista: 'mias' | 'todas' | 'anonimos'): Promise<void> {
    this.incVista.set(vista);
    this.incCarpeta.set(null);
    this.incSeleccion.set(null);
    this.incidenteDetalle.set(null);
    if (vista === 'anonimos') {
      await this.cargarIncidentes();
    } else {
      await this.cargarBandeja(vista);
    }
  }

  elegirCarpeta(clave: string): void {
    this.incCarpeta.update((actual) => (actual === clave ? null : clave));
    this.incSeleccion.set(null);
  }

  carpetaIcono(grupo?: string): string {
    const iconos: Record<string, string> = {
      direccion: '🏫',
      tutor: '🧑‍🏫',
      docente: '👩‍🏫',
      psicologia: '🧠',
    };
    return iconos[grupo ?? ''] ?? '📁';
  }

  async atenderDerivacionIncidencia(item: IncidenciaBandeja): Promise<void> {
    if (!item.derivacion_id) return;
    await this.ejecutar(async () => {
      await this.api.post(`/postgres/derivaciones/${item.derivacion_id}/atender`, {});
      this.notice.set('Derivación marcada como atendida.');
      const actualizada = { ...item, derivacion_estado: 'atendida' };
      this.incBandeja.update((lista) => lista.map((i) => (i.id === item.id ? actualizada : i)));
      this.incCarpetas.update((lista) =>
        lista.map((c) =>
          c.clave === item.carpeta ? { ...c, pendientes: Math.max(0, c.pendientes - 1) } : c,
        ),
      );
      this.incSeleccion.set(actualizada);
    });
  }

  private incidenciasAbiertasCon: string | null = null;

  private async abrirIncidencias(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    this.incidenciasAbiertasCon = params.keys.map((k) => `${k}=${params.get(k)}`).join('&');
    const ambito = params.get('ambito');
    const vista: 'mias' | 'todas' | 'anonimos' =
      ambito === 'todas' || ambito === 'anonimos' ? ambito : 'mias';
    this.incVista.set(vista);
    this.incSeleccion.set(null);
    this.incidenteDetalle.set(null);
    await Promise.all([
      vista === 'anonimos' ? Promise.resolve() : this.cargarBandeja(vista),
      this.cargarIncidentes(),
    ]);
    const carpeta = params.get('carpeta');
    this.incCarpeta.set(carpeta && this.incCarpetas().some((c) => c.clave === carpeta) ? carpeta : null);
    const incidenciaId = Number(params.get('incidencia'));
    if (incidenciaId) {
      const encontrada = this.incBandeja().find((item) => item.id === incidenciaId) ?? null;
      this.incSeleccion.set(encontrada);
    }
  }

  private async cargarBandeja(ambito: 'mias' | 'todas'): Promise<void> {
    this.cargandoBandeja.set(true);
    try {
      const data = await this.api.get<{ items?: IncidenciaBandeja[]; carpetas?: CarpetaIncidencias[] }>(
        `/postgres/incidencias?ambito=${ambito}`,
      );
      this.incBandeja.set(Array.isArray(data.items) ? data.items : []);
      this.incCarpetas.set(Array.isArray(data.carpetas) ? data.carpetas : []);
    } catch (error) {
      this.incBandeja.set([]);
      this.incCarpetas.set([]);
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargandoBandeja.set(false);
    }
  }

  private async cargarSeccion(section: string): Promise<void> {
    this.loading.set(!this.dashboard() && section === 'ps-inicio');
    try {
      switch (section) {
        case 'ps-inicio':
          await Promise.all([
            this.cargarDashboard(),
            this.cargarNotificacionesPanel(),
            this.cargarAlertas(),
            this.cargarSecciones(),
          ]);
          break;
        case 'ps-respuestas':
          await Promise.all([
            this.cargarFormularios(),
            this.cargarRespuestas(),
            this.cargarSecciones(),
          ]);
          break;
        case 'ps-formularios':
          await Promise.all([this.cargarFormularios(), this.cargarSecciones()]);
          break;
        case 'ps-tests-validados':
          await Promise.all([this.cargarTests(), this.cargarSecciones()]);
          break;
        case 'ps-alertas':
          await Promise.all([this.cargarAlertas(), this.cargarSecciones()]);
          break;
        case 'ps-chat':
          await this.cargarConversaciones();
          break;
        case 'ps-seguimiento':
          await Promise.all([this.cargarCasos(), this.cargarSecciones(), this.cargarEstudiantes()]);
          break;
        case 'ps-predicciones':
          await Promise.all([this.cargarSecciones(), this.cargarEstudiantes()]);
          break;
        case 'ps-derivaciones':
          await this.cargarDerivaciones();
          break;
        case 'ps-expediente':
          await Promise.all([this.cargarSecciones(), this.cargarEstudiantes()]);
          break;
        case 'ps-documentacion':
          await this.cargarDocumentos();
          break;
        case 'ps-incidencias':
          await this.abrirIncidencias();
          this.loading.set(false);
          return;
        default:
          await this.cargarDashboard();
      }
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async cargarDashboard(): Promise<void> {
    try {
      const data = await this.api.get<Dashboard>('/postgres/psicologia/dashboard');
      this.dashboard.set(data);
      if (Array.isArray(data.secciones)) this.secciones.set(data.secciones);
    } catch (error) {
      this.dashboard.set(null);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarNotificacionesPanel(): Promise<void> {
    this.cargandoNotificaciones.set(true);
    try {
      const respuesta = await this.api.get<
        { items?: NovedadPanel[]; no_leidas?: number; nuevas?: number } | NovedadPanel[]
      >('/postgres/novedades?limite=30');
      const items = Array.isArray(respuesta) ? respuesta : respuesta.items;
      const lista = Array.isArray(items) ? items : [];
      this.notificaciones.set(lista);
      this.notificacionesNoLeidas.set(
        Array.isArray(respuesta)
          ? lista.filter((item) => !item.leida).length
          : Number(respuesta.nuevas ?? respuesta.no_leidas) || 0,
      );
    } catch (error) {
      this.notificaciones.set([]);
      this.notificacionesNoLeidas.set(0);
      this.error.set(this.mensajeError(error));
    } finally {
      this.cargandoNotificaciones.set(false);
    }
  }

  private async cargarAlertas(): Promise<void> {
    try {
      const data = await this.api.get<AlertasRespuesta>(
        '/postgres/psicologia/alertas?estado=pendiente',
      );
      this.alertas.set(Array.isArray(data.alertas) ? data.alertas : []);
    } catch (error) {
      this.alertas.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarSecciones(): Promise<void> {
    try {
      const data = await this.api.get<Seccion[]>('/postgres/psicologia/secciones-asignadas');
      this.secciones.set(Array.isArray(data) ? data : []);
    } catch {
      const dashboard = this.dashboard();
      this.secciones.set(dashboard?.secciones ?? []);
    }
  }

  private async cargarFormularios(): Promise<void> {
    try {
      const data = await this.api.get<Formulario[]>('/postgres/formularios-psicologicos');
      this.formularios.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.formularios.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarRespuestas(): Promise<void> {
    try {
      const data = await this.api.get<RespuestaResumen[]>(
        '/postgres/psicologia/formularios/respuestas',
      );
      this.respuestas.set(Array.isArray(data) ? data : []);
    } catch {
      this.respuestas.set([]);
    }
  }

  private async cargarTests(): Promise<void> {
    try {
      const data = await this.api.get<TestValidado[]>('/postgres/psicologia/tests-validados');
      this.tests.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.tests.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarConversaciones(): Promise<void> {
    try {
      const data = await this.api.get<{ conversaciones?: ChatConversacion[] }>(
        '/postgres/psicologia/mensajes',
      );
      this.conversaciones.set(Array.isArray(data.conversaciones) ? data.conversaciones : []);
    } catch (error) {
      this.conversaciones.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarCasos(): Promise<void> {
    try {
      const data = await this.api.get<CasoSeguimiento[]>('/estudiantes/seguimiento/casos');
      this.casos.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.casos.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarEstudiantes(): Promise<void> {
    try {
      const data = await this.api.get<Estudiante[]>('/postgres/estudiantes');
      this.estudiantes.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.estudiantes.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarDerivaciones(): Promise<void> {
    try {
      const data = await this.api.get<Derivacion[]>('/postgres/derivaciones?estado=pendiente');
      this.derivaciones.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.derivaciones.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private hoy(): string {
    const ahora = new Date();
    const offset = ahora.getTimezoneOffset();
    const local = new Date(ahora.getTime() - offset * 60 * 1000);
    return local.toISOString().slice(0, 10);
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

  private mensajeError(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudo completar la solicitud.';
  }
}
