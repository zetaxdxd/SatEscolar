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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface PreguntaFormulario {
  id: number;
  pregunta?: string;
  tipo?: string;
  opciones?: string[];
}

interface FormularioActivo {
  id: number;
  titulo?: string;
  descripcion?: string;
  habilitado_por?: string;
  fecha_habilitacion?: string;
  created_at?: string;
  preguntas?: PreguntaFormulario[];
}

interface HistorialCuestionario {
  id: number;
  titulo?: string;
  fecha_respondida?: string;
  estado?: string;
}

interface MensajeChat {
  id: string | number;
  remitente?: string;
  contenido?: string;
  creado_en?: string;
}

interface PerfilEstudiante {
  dni?: string;
  fecha_nacimiento?: string;
  direccion?: string;
  telefono?: string;
  con_quien_vive?: string;
  situacion_convivencia?: string;
  antecedentes?: string | null;
  apoderado_nombre?: string;
  apoderado_parentesco?: string;
  apoderado_telefono?: string;
  nee?: string;
  nee_detalle?: string | null;
}

interface HistorialExpediente {
  perfil?: PerfilEstudiante | null;
  estudiante?: {
    nombres?: string;
    apellidos?: string;
    grado?: string;
    letra?: string;
    nivel?: string;
  } | null;
  incidencias?: {
    id: number;
    fecha_incidencia?: string;
    tipo?: string;
    descripcion?: string;
    observacion?: string;
    rol_creador?: string;
  }[];
  derivaciones?: {
    id: number;
    fecha_derivacion?: string;
    destino?: string;
    estado?: string;
    motivo?: string;
    informe?: string;
  }[];
}

interface RespuestaSolicitud {
  enviado_a?: string;
  modo?: string;
  codigo_dev?: string | null;
  mensaje?: string;
}

interface OpcionFicha {
  valor: string;
  texto: string;
  key?: string;
}

interface CampoFicha {
  key: string;
  label: string;
  tipo: 'text' | 'email' | 'tel' | 'date' | 'textarea' | 'select' | 'radio' | 'check';
  opciones?: OpcionFicha[];
  requerido?: boolean;
  ancho?: boolean;
}

interface SeccionFicha {
  numero: number;
  titulo: string;
  campos: CampoFicha[];
  familiar?: boolean;
}

interface FichaResponse {
  completada?: boolean;
  datos?: Record<string, unknown> | null;
  ficha?: { updated_at?: string | null } | null;
}

const opciones = (...pares: [string, string][]): OpcionFicha[] =>
  pares.map(([valor, texto]) => ({ valor, texto }));

const opcionesSimples = (...textos: string[]): OpcionFicha[] =>
  textos.map((texto) => ({ valor: texto, texto }));

const SI_NO = opciones(['Si', 'Sí'], ['No', 'No']);

const checkGroup = (key: string, label: string, pares: [string, string][]): CampoFicha => ({
  key,
  label,
  tipo: 'check',
  opciones: pares.map(([opcionKey, texto]) => ({ key: opcionKey, valor: 'Si', texto })),
});

const siNoCampo = (key: string, label: string): CampoFicha => ({
  key,
  label,
  tipo: 'radio',
  opciones: SI_NO,
});

const FAMILIA_COLUMNAS: { key: string; label: string; tipo: 'text' | 'tel' }[] = [
  { key: 'nombre', label: 'Apellidos y Nombres', tipo: 'text' },
  { key: 'edad', label: 'Edad', tipo: 'text' },
  { key: 'instruccion', label: 'Grado de Instrucción', tipo: 'text' },
  { key: 'ocupacion', label: 'Ocupación', tipo: 'text' },
  { key: 'celular', label: 'Celular', tipo: 'tel' },
  { key: 'viven', label: '¿Viven? (SI/NO)', tipo: 'text' },
];

const MAP_VIVE_A_PERFIL: Record<string, string> = {
  'Ambos Padres': 'padres',
  'Solo Madre': 'madre',
  'Solo Padre': 'padre',
  'Solo Abuelos': 'abuelos',
  Hermanos: 'otro',
  'Madre y Padrastro': 'otro',
  'Padre y Madrastra': 'otro',
  'Tíos y Abuela': 'abuelos',
  Otros: 'otro',
};

const MAP_RELACION_A_PERFIL: Record<string, string> = {
  Armoniosas: 'estable',
  'Regularmente Armoniosas': 'estable',
  Conflictivas: 'conflictiva',
  Violentas: 'violencia',
};

const VIVES_LABELS: Record<string, string> = {
  vives_ambospadres: 'Ambos Padres',
  vives_solomadre: 'Solo Madre',
  vives_solopadre: 'Solo Padre',
  vives_soloabuelos: 'Solo Abuelos',
  vives_hermanos: 'Hermanos',
  vives_madrastra: 'Madre y Padrastro',
  vives_padrastra: 'Padre y Madrastra',
  vives_tios: 'Tíos y Abuela',
  vives_otros: 'Otros',
};

const SECCIONES_FICHA: SeccionFicha[] = [
  {
    numero: 1,
    titulo: 'Datos Generales',
    campos: [
      { key: 'apellidos', label: 'Apellidos y Nombres', tipo: 'text', requerido: true, ancho: true },
      { key: 'edad', label: 'Edad', tipo: 'text' },
      {
        key: 'grado',
        label: 'Grado',
        tipo: 'select',
        opciones: opciones(
          ['1ro', '1° Año'],
          ['2do', '2° Año'],
          ['3ro', '3° Año'],
          ['4to', '4° Año'],
          ['5to', '5° Año'],
        ),
      },
      { key: 'seccion', label: 'Sección', tipo: 'text' },
      { key: 'email', label: 'Correo Electrónico', tipo: 'email' },
      { key: 'residencia', label: 'Lugar de Residencia', tipo: 'text' },
      {
        key: 'sexo',
        label: 'Sexo',
        tipo: 'select',
        opciones: opciones(['M', 'Masculino'], ['F', 'Femenino']),
      },
      { key: 'celular', label: 'Celular', tipo: 'tel' },
      { key: 'fechanac', label: 'Fecha de Nacimiento', tipo: 'date' },
      { key: 'lugarnac', label: 'Lugar de Nacimiento', tipo: 'text' },
      { key: 'domicilio', label: 'Domicilio', tipo: 'text' },
      { key: 'distrito', label: 'Distrito', tipo: 'text' },
      { key: 'emergencia', label: 'En una Emergencia Acudir a:', tipo: 'text' },
      { key: 'telefono', label: 'Teléfono Fijo', tipo: 'tel' },
    ],
  },
  {
    numero: 2,
    titulo: 'Aspecto Familiar',
    familiar: true,
    campos: [
      checkGroup('grp_vives', '2.2. ¿Con quién vives?', [
        ['vives_ambospadres', 'Ambos Padres'],
        ['vives_solomadre', 'Solo Madre'],
        ['vives_solopadre', 'Solo Padre'],
        ['vives_soloabuelos', 'Solo Abuelos'],
        ['vives_hermanos', 'Hermanos'],
        ['vives_madrastra', 'Madre y Padrastro'],
        ['vives_padrastra', 'Padre y Madrastra'],
        ['vives_tios', 'Tíos y Abuela'],
        ['vives_otros', 'Otros'],
      ]),
      {
        key: 'relaciones_familiares',
        label: '2.3. Las relaciones familiares en tu hogar son:',
        tipo: 'radio',
        opciones: opcionesSimples(
          'Armoniosas',
          'Regularmente Armoniosas',
          'Conflictivas',
          'Violentas',
        ),
      },
      checkGroup('grp_problemas_hogar', '2.4. ¿Qué problemas presenta el hogar?', [
        ['prob_violencia', 'Violencia Familiar'],
        ['prob_comunicacion', 'Escasa Comunicación'],
        ['prob_economicos', 'Problemas Económicos'],
        ['prob_salud', 'Problemas de Salud'],
        ['prob_otros', 'Otros'],
      ]),
      {
        key: 'dificultad_comunicacion',
        label: '2.5. Generalmente la dificultad de comunicarte con tu familia es por:',
        tipo: 'radio',
        opciones: opcionesSimples(
          'Falta de Tiempo',
          'Desinterés',
          'Temor',
          'No Hay Dificultad',
        ),
      },
      checkGroup('grp_apoyo_tareas', '2.6. Cuando haces tus tareas ¿Quién te apoya?', [
        ['apoya_mama', 'Mamá'],
        ['apoya_papa', 'Papá'],
        ['apoya_hermanos', 'Hermanos'],
        ['apoya_abuelos', 'Abuelos'],
        ['apoya_solo', 'Hago Solo mi Tarea'],
        ['apoya_prof', 'Profesor Particular'],
        ['apoya_nadie', 'No Tengo a Nadie'],
        ['apoya_tios', 'Tíos'],
      ]),
    ],
  },
  {
    numero: 3,
    titulo: 'Aspecto Laboral y Económico',
    campos: [
      { key: 'papa_trabaja', label: '3.1. ¿Tu papá trabaja?', tipo: 'radio', opciones: SI_NO },
      checkGroup('grp_papa_trabajo', '3.1. Tipo de trabajo del papá', [
        ['papa_permanente', 'Trabajo Permanente'],
        ['papa_eventual', 'Trabajo Eventual'],
        ['papa_comerciante', 'Comerciante'],
        ['papa_chacra', 'Trabaja en Chacra'],
      ]),
      { key: 'papa_donde', label: '¿Dónde trabaja tu papá?', tipo: 'text' },
      { key: 'papa_que', label: '¿En qué trabaja tu papá?', tipo: 'text' },
      { key: 'mama_trabaja', label: '3.2. ¿Tu mamá trabaja?', tipo: 'radio', opciones: SI_NO },
      checkGroup('grp_mama_trabajo', '3.2. Tipo de trabajo de la mamá', [
        ['mama_permanente', 'Trabajo Permanente'],
        ['mama_eventual', 'Trabajo Eventual'],
        ['mama_comerciante', 'Comerciante'],
        ['mama_chacra', 'Trabaja en Chacra'],
      ]),
      { key: 'mama_donde', label: '¿Dónde trabaja tu mamá?', tipo: 'text' },
      { key: 'mama_que', label: '¿En qué trabaja tu mamá?', tipo: 'text' },
      {
        key: 'ingreso_familiar',
        label: '3.3. ¿Cuánto es el ingreso familiar mensual?',
        tipo: 'radio',
        opciones: opcionesSimples('Menos de 200', 'De 200 a 400', 'De 400 a 700', 'De 700 a Más'),
      },
      checkGroup('grp_prioridad_ingresos', '3.4. ¿En qué priorizan sus ingresos tus padres?', [
        ['prioridad_alimentos', 'Alimentos'],
        ['prioridad_educacion', 'Educación'],
        ['prioridad_vestimenta', 'Vestimenta'],
        ['prioridad_artefactos', 'Artefactos'],
        ['prioridad_telecable', 'Telecable'],
        ['prioridad_otros', 'Otros'],
      ]),
      {
        key: 'estudiante_trabaja',
        label: '3.5. Condición del estudiante. ¿Trabajas?',
        tipo: 'radio',
        opciones: SI_NO,
      },
      { key: 'estudiante_lugar', label: 'Lugar de trabajo', tipo: 'text' },
      { key: 'estudiante_ocupacion', label: 'Ocupación', tipo: 'text' },
      { key: 'estudiante_horario', label: 'Horario', tipo: 'text' },
      { key: 'estudiante_pagan', label: '¿Cuánto te pagan?', tipo: 'text' },
      checkGroup('grp_gasto_pago', '3.6. ¿En qué gastas lo que te pagan?', [
        ['gasto_padres', 'Le Doy a Mis Padres'],
        ['gasto_ropa', 'Compro Mi Ropa'],
        ['gasto_diarios', 'Gastos Diarios'],
        ['gasto_internet', 'Para Internet'],
        ['gasto_recreacion', 'Diversión y Recreación'],
        ['gasto_otros', 'Otros'],
      ]),
    ],
  },
  {
    numero: 4,
    titulo: 'Aspecto Vivienda',
    campos: [
      {
        key: 'vivienda_tipo',
        label: '4.1. Tu vivienda es:',
        tipo: 'radio',
        opciones: opcionesSimples('Propia', 'Alquilada', 'Alojados', 'Otros'),
      },
      {
        key: 'material_vivienda',
        label: '4.2. Tu vivienda es de material:',
        tipo: 'radio',
        opciones: opciones(['Noble', 'Noble (Ladrillo)'], ['Madera', 'Madera'], ['Otros', 'Otros']),
      },
      {
        key: 'piso_tipo',
        label: '4.3. El piso de tu casa es de:',
        tipo: 'radio',
        opciones: opcionesSimples('Cemento', 'Madera', 'Tierra'),
      },
      { key: 'habitaciones', label: '4.4. Número de habitaciones:', tipo: 'text' },
      checkGroup('grp_vivienda_cuenta', '4.5. Tu vivienda cuenta con:', [
        ['vivienda_cocina', 'Cocina'],
        ['vivienda_dormitorio', 'Dormitorio(s)'],
        ['vivienda_comedor', 'Comedor'],
        ['vivienda_sshh', 'SSHH'],
        ['vivienda_biblioteca', 'Biblioteca'],
        ['vivienda_patio', 'Patio'],
        ['vivienda_sala', 'Sala'],
        ['vivienda_jardines', 'Jardines'],
        ['vivienda_uncuarto', 'Solo Un Cuarto'],
        ['vivienda_letrina', 'Letrina'],
      ]),
      checkGroup('grp_servicios', '4.6. Tu casa tiene servicio de:', [
        ['servicio_agua', 'Agua'],
        ['servicio_luz', 'Luz'],
        ['servicio_desague', 'Desagüe'],
        ['servicio_telecable', 'Telecable'],
        ['servicio_internet', 'Internet'],
      ]),
      checkGroup('grp_casa_tiene', '4.7. En tu casa tienes:', [
        ['tiene_computadora', 'Computadora'],
        ['tiene_television', 'Televisión'],
        ['tiene_refrigeradora', 'Refrigeradora'],
        ['tiene_lavadora', 'Lavadora'],
        ['tiene_cable', 'Cable'],
        ['tiene_cocina', 'Cocina'],
      ]),
      {
        key: 'distancia_ie',
        label: '4.8. ¿A qué distancia se encuentra la IE desde tu casa?',
        tipo: 'radio',
        opciones: opcionesSimples('Menos de 1 km', '2 km', '3 km', '4 km', 'Más de 5 km'),
      },
      {
        key: 'transporte_ie',
        label: '4.9. ¿Cómo te trasladas de tu casa al colegio?',
        tipo: 'radio',
        opciones: opciones(
          ['Caminando', 'Caminando'],
          ['Bicicleta', 'En Bicicleta'],
          ['Moto Lineal', 'En Moto Lineal'],
          ['Mototaxi', 'En Mototaxi'],
          ['Carro', 'En Carro'],
        ),
      },
    ],
  },
  {
    numero: 5,
    titulo: 'Aspecto de Salud',
    campos: [
      checkGroup('grp_dificultades_fisicas', '5.1. Presenta dificultades físicas en la:', [
        ['dificultad_vision', 'Visión'],
        ['dificultad_auditiva', 'Auditiva'],
        ['dificultad_fisica', 'Físico'],
        ['dificultad_cardiaca', 'Cardíaca'],
      ]),
      {
        key: 'asegurado_en',
        label: '5.2. Estás asegurado en:',
        tipo: 'radio',
        opciones: opcionesSimples('ESSALUD', 'SIS', 'No estoy asegurado', 'Otros'),
      },
      {
        key: 'enfermedad',
        label: '5.3. ¿Sufres de alguna enfermedad que requiere tratamiento? Menciónalo:',
        tipo: 'textarea',
      },
    ],
  },
  {
    numero: 6,
    titulo: 'Aspecto de Alimentación',
    campos: [
      checkGroup('grp_consume_dia', '6.1. Consumes al día:', [
        ['consume_desayuno', 'Desayuno'],
        ['consume_refrigerio', 'Refrigerio'],
        ['consume_almuerzo', 'Almuerzo'],
        ['consume_cena', 'Cena'],
      ]),
      {
        key: 'vaacolegio',
        label: '6.2. Al colegio vas:',
        tipo: 'radio',
        opciones: opciones(
          ['Habiendo tomado desayuno', 'Habiendo tomado desayuno'],
          ['Sin tomar desayuno', 'Sin tomar desayuno'],
          ['Con dinero para comprar', 'Con dinero para comprar desayuno'],
          ['Llevando desayuno', 'Llevando mi desayuno'],
        ),
      },
      checkGroup('grp_propina', '6.3. Prefieres gastar tu propina en:', [
        ['propina_golosinas', 'Golosinas'],
        ['propina_gaseosa', 'Gaseosa'],
        ['propina_frutas', 'Frutas'],
        ['propina_comida', 'Comida Preparada'],
        ['propina_otros', 'Otros'],
      ]),
      {
        key: 'productos_localidad',
        label: '6.4. ¿Consumes productos de la localidad o la región?',
        tipo: 'radio',
        opciones: opciones(['No', 'No'], ['Si', 'Sí']),
      },
      { key: 'cuales_productos', label: '¿Cuáles?', tipo: 'text' },
      { key: 'por_que_no', label: 'Si es NO, diga porqué:', tipo: 'textarea' },
    ],
  },
  {
    numero: 7,
    titulo: 'Aspecto Académico',
    campos: [
      siNoCampo('repitente', '7.1. ¿Eres repitente?'),
      siNoCampo('horario_estudio', '7.2. ¿Has elaborado tu horario de estudio en casa?'),
      siNoCampo('cumples_tareas', '7.3. ¿Cumples tus tareas?'),
      siNoCampo('ambiente_estudio', '7.4. ¿Tienes un ambiente adecuado en casa para el estudio?'),
      siNoCampo('esquema_temas', '7.5. ¿Elaboras esquema organizado de temas estudiados?'),
      siNoCampo('distrae_facilidad', '7.6. ¿Te distraes con facilidad?'),
      siNoCampo('nervioso_examen', '7.7. ¿Te pones nervioso al dar examen?'),
      siNoCampo('olvidas_facilidad', '7.8. ¿Te olvidas fácilmente de lo que estudias?'),
      siNoCampo('miedo_expresarse', '7.9. ¿Tienes miedo a expresarte frente a compañeros?'),
      siNoCampo('exponer_trabajos', '7.10. ¿Te gusta salir a exponer tus trabajos?'),
      siNoCampo('comprendes_lees', '7.11. ¿Comprendes lo que lees?'),
      siNoCampo('comprendes_escuchas', '7.12. ¿Comprendes cuando escuchas en clase?'),
      siNoCampo('temor_preguntar', '7.13. ¿Tienes temor de preguntar dudas al profesor?'),
      siNoCampo('confianza_profesores', '7.14. ¿Tienes confianza en tus profesores?'),
      { key: 'area_gusta', label: '7.15. ¿Cuál es el área que más te gusta?', tipo: 'text' },
      { key: 'area_nogusta', label: '7.16. ¿Cuál es el área que menos te gusta?', tipo: 'text' },
    ],
  },
  {
    numero: 8,
    titulo: 'Aspecto Emocional',
    campos: [
      siNoCampo('eres_nervioso', '8.1. ¿Eres nervioso?'),
      siNoCampo('eres_timido', '8.2. ¿Eres tímido?'),
      siNoCampo('nadie_te_quiere', '8.3. ¿Sientes que nadie te quiere?'),
      siNoCampo('mas_amigos', '8.4. ¿Tienes más de un amigo o amiga?'),
      siNoCampo('llaman_atencion', '8.5. ¿Te llaman la atención por interrumpir clases?'),
      siNoCampo('obedeces_instrucciones', '8.6. ¿Obedeces instrucciones/indicaciones?'),
      siNoCampo('alteras_facilidad', '8.7. ¿Te alteras con facilidad?'),
      siNoCampo('fallecido_recientemente', '8.8. ¿Tienes familiar que haya fallecido recientemente?'),
    ],
  },
  {
    numero: 9,
    titulo: 'Aspecto Social',
    campos: [
      siNoCampo('evasion_colegio', '9.1. ¿Te evades del colegio cuando no te gusta la clase?'),
      siNoCampo('control_emociones', '9.2. ¿Pierdes control emocional cuando te agreden?'),
      siNoCampo('estimulante_curiosidad', '9.3. ¿Consumiste algún estimulante por curiosidad?'),
      siNoCampo('licor_invitan', '9.4. Si te invitan una copa de licor ¿tomas?'),
      siNoCampo('das_iniciativas', '9.5. ¿Das iniciativas y compartes conocimientos?'),
      siNoCampo('dirigir_trabajo', '9.6. ¿Te gusta dirigir el trabajo en equipo?'),
      siNoCampo('internet_juegos', '9.7. ¿Te gusta internet porque entras a juegos?'),
      siNoCampo('internet_estudio', '9.8. ¿Te gusta internet para bajar info de estudio?'),
    ],
  },
  {
    numero: 10,
    titulo: 'Aspecto Personal',
    campos: [
      siNoCampo('afecto_compañeros', '10.1. ¿Tus compañeros te brindan afecto y comprensión?'),
      siNoCampo('pensado_irte', '10.2. ¿Has pensado en irte de casa?'),
      siNoCampo('pensamiento_suicida', '10.3. ¿En algún momento pensaste en quitarte la vida?'),
      siNoCampo('mejor_que_padres', '10.4. ¿Te gustaría ser mejor que tus padres?'),
      siNoCampo('cuidar_aspecto', '10.5. ¿Te interesa cuidar tu aspecto personal?'),
      { key: 'problemas_comparten', label: '10.6. Cuando tienes problemas los compartes con:', tipo: 'text' },
      {
        key: 'carrera_profesional',
        label: '10.7. ¿Qué carrera profesional te gustaría estudiar?',
        tipo: 'text',
      },
      { key: 'valores_importantes', label: '10.8. ¿Qué valores son más importantes para ti?', tipo: 'textarea' },
    ],
  },
  {
    numero: 11,
    titulo: 'Tus Habilidades',
    campos: [
      { key: 'deportes_practicas', label: '11.1. ¿Qué deportes practicas?', tipo: 'text' },
      checkGroup('grp_actividades', '11.2. ¿En qué actividades participas?', [
        ['actividad_canto', 'Canto'],
        ['actividad_declamacion', 'Declamación'],
        ['actividad_teatro', 'Teatro'],
        ['actividad_danza', 'Danza'],
        ['actividad_pintura', 'Pintura'],
        ['actividad_otro', 'Otro'],
      ]),
      { key: 'otra_actividad', label: 'Indique otra actividad:', tipo: 'text' },
    ],
  },
];

@Component({
  selector: 'app-estudiante',
  imports: [RouterLink],
  templateUrl: './estudiante.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstudianteComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly section = signal('est-inicio');
  readonly cargandoFormulario = signal(true);
  readonly cargandoHistorial = signal(true);
  readonly cargandoPerfil = signal(false);
  readonly cargandoChat = signal(false);
  readonly enviando = signal(false);
  readonly guardando = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly formulario = signal<FormularioActivo | null>(null);
  readonly historial = signal<HistorialCuestionario[]>([]);
  readonly respuestas = signal<Record<number, string>>({});
  readonly fichaCompletada = signal<boolean | null>(null);
  readonly perfil = signal<PerfilEstudiante | null>(null);
  readonly expediente = signal<HistorialExpediente | null>(null);
  readonly detalleHistorial = signal<HistorialCuestionario | null>(null);
  readonly mensajes = signal<MensajeChat[]>([]);
  readonly enviandoMensaje = signal(false);
  readonly textoChat = signal('');
  readonly fotoBase64 = signal<string | null>(null);
  readonly descripcionReporte = signal('');
  readonly eliminacionAbierta = signal(false);
  readonly eliminacionPaso = signal<1 | 2>(1);
  readonly eliminacionAccion = signal<'chat' | 'mensaje'>('chat');
  readonly eliminacionMensajeId = signal<string | number | null>(null);
  readonly eliminacionInfo = signal('');
  readonly eliminando = signal(false);
  readonly cargandoFicha = signal(false);
  readonly guardandoFicha = signal(false);
  readonly fichaCargada = signal(false);
  readonly fichaDatos = signal<Record<string, string>>({});
  readonly fichaGuardadaEn = signal<string | null>(null);
  readonly hermanos = signal(1);
  readonly mensajeFicha = signal('');
  readonly mensajeFichaError = signal(false);

  readonly seccionesFicha = SECCIONES_FICHA;
  readonly familiaColumnas = FAMILIA_COLUMNAS;

  eliminacionPassword = '';
  eliminacionCodigo = '';

  readonly filasFamilia = computed(() => [
    { titulo: 'Padre', prefijo: 'padre' },
    { titulo: 'Madre', prefijo: 'madre' },
    ...Array.from({ length: this.hermanos() }, (_, index) => ({
      titulo: 'Herman@',
      prefijo: `hermano_${index + 1}`,
    })),
  ]);

  readonly primerNombre = computed(() => {
    const nombre = this.auth.user()?.fullName || 'Estudiante';
    return nombre.split(' ')[0] || nombre;
  });

  readonly grupo = computed(() => {
    const user = this.auth.user();
    return [user?.nivel, user?.grado, user?.seccion].filter(Boolean).join(' ') || 'Sin sección';
  });

  readonly bloqueadoPorFicha = computed(() => this.fichaCompletada() === false);

  readonly preguntas = computed(() => this.formulario()?.preguntas ?? []);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const section = params.get('section') || 'est-inicio';
      const permitidas = new Set([
        'est-inicio',
        'est-cuestionarios',
        'est-chat',
        'est-perfil',
        'reporte',
        'ficha',
      ]);
      if (!permitidas.has(section)) {
        void this.router.navigateByUrl('/app/estudiante/est-inicio', { replaceUrl: true });
        return;
      }
      this.section.set(section);
      this.activarSeccion(section);
    });
  }

  nombreCompleto(): string {
    return this.auth.user()?.fullName || 'Estudiante';
  }

  irCuestionarios(): void {
    if (this.bloqueadoPorFicha()) {
      this.mostrarError('Primero completa tu Ficha Diagnóstica Socioeducativa.');
      return;
    }
    void this.router.navigateByUrl('/app/estudiante/est-cuestionarios');
  }

  fecha(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  fechaCorta(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  responder(id: number, event: Event): void {
    const value = (event.target as HTMLSelectElement | HTMLTextAreaElement).value;
    this.respuestas.update((actual) => ({ ...actual, [id]: value }));
  }

  async enviarFormulario(): Promise<void> {
    const formulario = this.formulario();
    if (!formulario) return;
    if (this.bloqueadoPorFicha()) {
      this.mostrarError('Primero completa tu Ficha Diagnóstica Socioeducativa.');
      return;
    }

    const respuestas = this.preguntas().map((pregunta) => ({
      preguntaId: Number(pregunta.id),
      respuesta: String(this.respuestas()[pregunta.id] ?? '').trim(),
    }));
    if (respuestas.length === 0 || respuestas.some((item) => !item.respuesta)) {
      this.mostrarError('Completa todas las preguntas antes de enviar.');
      return;
    }

    this.enviando.set(true);
    this.error.set('');
    try {
      await this.api.post(`/postgres/estudiantes/me/formularios/${formulario.id}/respuestas`, {
        respuestas,
      });
      this.respuestas.set({});
      this.notice.set('Respuestas enviadas correctamente. Gracias por responder con sinceridad.');
      await Promise.all([this.cargarFormulario(), this.cargarHistorial()]);
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo enviar el formulario.');
    } finally {
      this.enviando.set(false);
    }
  }

  verDetalleHistorial(item: HistorialCuestionario): void {
    this.detalleHistorial.set(this.detalleHistorial()?.id === item.id ? null : item);
  }

  async enviarMensaje(): Promise<void> {
    const contenido = this.textoChat().trim();
    if (!contenido || this.enviandoMensaje()) return;
    this.enviandoMensaje.set(true);
    this.error.set('');
    try {
      await this.api.post('/postgres/mensajes', { contenido });
      this.textoChat.set('');
      await this.cargarChat(true);
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    } finally {
      this.enviandoMensaje.set(false);
    }
  }

  abrirEliminacionChat(): void {
    this.prepararEliminacion('chat', null, 'Paso 1: confirma tu contraseña');
  }

  abrirEliminacionMensaje(id: string | number): void {
    this.prepararEliminacion('mensaje', id, 'Paso 1: confirma tu contraseña');
  }

  cerrarEliminacion(): void {
    this.eliminacionAbierta.set(false);
    this.eliminacionPassword = '';
    this.eliminacionCodigo = '';
    this.eliminacionPaso.set(1);
    this.eliminacionInfo.set('');
  }

  async solicitarEliminacion(): Promise<void> {
    if (!this.eliminacionPassword.trim()) {
      this.mostrarError('Ingresa tu contraseña.');
      return;
    }
    const ruta =
      this.eliminacionAccion() === 'mensaje'
        ? `/postgres/mensajes/${this.eliminacionMensajeId()}/eliminar/solicitar`
        : '/postgres/mensajes/borrar-chat/solicitar';

    this.eliminando.set(true);
    this.error.set('');
    try {
      const data = await this.api.post<RespuestaSolicitud>(ruta, {
        contrasena: this.eliminacionPassword,
      });
      if (data.codigo_dev) this.eliminacionCodigo = data.codigo_dev;
      const destino = data.enviado_a ? ` a ${data.enviado_a}` : '';
      const demo = data.codigo_dev ? ` Código demo: ${data.codigo_dev}.` : '';
      this.eliminacionInfo.set(
        `Enviamos un código${destino}. ${data.modo === 'dev' ? 'El correo no está configurado; usa el código mostrado.' : 'Revisa tu bandeja de correo.'}${demo}`,
      );
      this.eliminacionPaso.set(2);
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo verificar la contraseña.');
    } finally {
      this.eliminando.set(false);
    }
  }

  async confirmarEliminacion(): Promise<void> {
    if (!this.eliminacionCodigo.trim()) {
      this.mostrarError('Ingresa el código de verificación.');
      return;
    }
    const accion = this.eliminacionAccion();
    const ruta =
      accion === 'mensaje'
        ? `/postgres/mensajes/${this.eliminacionMensajeId()}/eliminar/confirmar`
        : '/postgres/mensajes/borrar-chat/confirmar';

    this.eliminando.set(true);
    this.error.set('');
    try {
      await this.api.post(ruta, { codigo: this.eliminacionCodigo.trim() });
      this.cerrarEliminacion();
      this.notice.set(
        accion === 'mensaje' ? 'Mensaje eliminado correctamente.' : 'Chat eliminado correctamente.',
      );
      await this.cargarChat(true);
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    } finally {
      this.eliminando.set(false);
    }
  }

  onFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.mostrarError('Selecciona una imagen válida.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.fotoBase64.set(String(reader.result || ''));
      input.value = '';
    };
    reader.readAsDataURL(file);
  }

  quitarFoto(): void {
    this.fotoBase64.set(null);
  }

  async enviarReporte(): Promise<void> {
    const descripcion = this.descripcionReporte().trim();
    if (!descripcion) {
      this.mostrarError('Escribe una descripción del incidente.');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    try {
      await this.api.post('/estudiantes/incidente', {
        descripcion,
        fotoBase64: this.fotoBase64() || null,
      });
      this.descripcionReporte.set('');
      this.fotoBase64.set(null);
      this.notice.set(
        'Reporte enviado de forma anónima. Será revisado por el área psicopedagógica.',
      );
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo enviar el reporte.');
    } finally {
      this.guardando.set(false);
    }
  }

  fichaValor(key: string): string {
    return this.fichaDatos()[key] ?? '';
  }

  setFicha(key: string, event: Event): void {
    if (!key) return;
    const input = event.target as HTMLInputElement;
    if (input.type === 'checkbox') {
      if (input.checked) {
        this.fichaDatos.update((datos) => ({ ...datos, [key]: 'Si' }));
      } else {
        this.fichaDatos.update((datos) => {
          const copia = { ...datos };
          delete copia[key];
          return copia;
        });
      }
      return;
    }
    this.fichaDatos.update((datos) => ({ ...datos, [key]: input.value }));
  }

  agregarHermano(): void {
    this.hermanos.update((total) => total + 1);
  }

  quitarHermano(): void {
    if (this.hermanos() <= 1) return;
    const prefijo = `fam_hermano_${this.hermanos()}_`;
    this.fichaDatos.update((datos) => {
      const copia = { ...datos };
      for (const key of Object.keys(copia)) {
        if (key.startsWith(prefijo)) delete copia[key];
      }
      return copia;
    });
    this.hermanos.update((total) => total - 1);
  }

  async cargarFicha(): Promise<void> {
    if (this.cargandoFicha()) return;
    this.cargandoFicha.set(true);
    this.mensajeFicha.set('');
    this.mensajeFichaError.set(false);
    try {
      const data = await this.api.get<FichaResponse>('/postgres/ficha-diagnostica');
      const datos: Record<string, string> = {};
      for (const [key, value] of Object.entries(data.datos || {})) {
        if (value === null || value === undefined) continue;
        datos[key] = Array.isArray(value) ? value.join(', ') : String(value);
      }
      const indices = Object.keys(datos)
        .filter((key) => /^fam_hermano_\d+_nombre$/.test(key))
        .map((key) => Number(key.match(/^fam_hermano_(\d+)_nombre$/)?.[1] || 1))
        .filter((numero) => Number.isFinite(numero));
      this.fichaDatos.set(datos);
      this.hermanos.set(Math.max(1, ...indices));
      this.fichaCompletada.set(Boolean(data.completada));
      this.fichaGuardadaEn.set(data.ficha?.updated_at || null);
      this.fichaCargada.set(true);
    } catch (err) {
      this.mensajeFicha.set(err instanceof Error ? err.message : 'No se pudo cargar la ficha.');
      this.mensajeFichaError.set(true);
    } finally {
      this.cargandoFicha.set(false);
    }
  }

  async guardarFicha(): Promise<void> {
    const datos = this.datosFicha();
    if (!datos['apellidos']) {
      this.mensajeFicha.set('Escribe al menos tus Apellidos y Nombres.');
      this.mensajeFichaError.set(true);
      return;
    }
    this.guardandoFicha.set(true);
    this.mensajeFicha.set('Guardando tu ficha...');
    this.mensajeFichaError.set(false);
    try {
      const ficha = await this.api.post<{ updated_at?: string } | null>(
        '/postgres/ficha-diagnostica',
        { datos },
      );
      this.fichaDatos.set(datos);
      this.fichaCompletada.set(true);
      this.fichaGuardadaEn.set(ficha?.updated_at || new Date().toISOString());
      this.mensajeFicha.set('Ficha guardada. ¡Bienvenido!');
      this.mensajeFichaError.set(false);
    } catch (err) {
      this.mensajeFicha.set(
        err instanceof Error ? `Error: ${err.message}` : 'No se pudo guardar la ficha.',
      );
      this.mensajeFichaError.set(true);
    } finally {
      this.guardandoFicha.set(false);
    }
  }

  descargarWordFicha(): void {
    const html = this.construirWordFicha(this.datosFicha());
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'Ficha_Diagnostica_Socioeducativa_COMPLETA.doc';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.mensajeFicha.set('Word descargado (cuestionario completo).');
    this.mensajeFichaError.set(false);
  }

  private datosFicha(): Record<string, string> {
    const datos: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.fichaDatos())) {
      if (value !== undefined && value !== null && value !== '') datos[key] = value;
    }
    if (datos['apellidos'] && !datos['apellidosNombres']) datos['apellidosNombres'] = datos['apellidos'];
    if (datos['email'] && !datos['correo']) datos['correo'] = datos['email'];
    if (datos['residencia'] && !datos['lugarResidencia']) {
      datos['lugarResidencia'] = datos['residencia'];
    }
    if (datos['fechanac'] && !datos['fechaNacimiento']) {
      datos['fechaNacimiento'] = datos['fechanac'];
    }
    if (datos['lugarnac'] && !datos['lugarNacimiento']) {
      datos['lugarNacimiento'] = datos['lugarnac'];
    }
    if (datos['emergencia'] && !datos['emergenciaAcudir']) {
      datos['emergenciaAcudir'] = datos['emergencia'];
    }
    if (datos['telefono'] && !datos['telefonoFijo']) {
      datos['telefonoFijo'] = datos['telefono'];
    }
    const marcados = Object.keys(VIVES_LABELS).filter((key) => datos[key]);
    if (marcados.length && !datos['conQuienVives']) {
      const primero = VIVES_LABELS[marcados[0]];
      datos['conQuienVives'] = MAP_VIVE_A_PERFIL[primero] || 'otro';
      datos['conQuienVivesLabel'] = marcados.map((key) => VIVES_LABELS[key]).join(', ');
    }
    if (datos['relaciones_familiares'] && !datos['situacion_convivencia']) {
      const situacion = MAP_RELACION_A_PERFIL[datos['relaciones_familiares']];
      if (situacion) datos['situacion_convivencia'] = situacion;
    }
    return datos;
  }

  private construirWordFicha(datos: Record<string, string>): string {
    const esc = (value: unknown): string =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const td = 'border:1px solid #8a8a8a;padding:7px 9px;font-size:11pt;vertical-align:top;';
    const tdLabel = `${td}width:40%;font-weight:bold;color:#1a3a5c;`;
    const nombre = esc(datos['apellidos'] || datos['apellidosNombres'] || 'Estudiante');
    const filaValor = (label: string, valorHtml: string): string =>
      `<tr><td style="${tdLabel}">${esc(label)}</td><td style="${td}">${valorHtml || '—'}</td></tr>`;

    let contenido = '';
    for (const seccion of SECCIONES_FICHA) {
      contenido += `<h2 style="font-size:14pt;color:#1a3a5c;border-bottom:2px solid #1a3a5c;padding-bottom:4px;margin:22px 0 12px;text-transform:uppercase;">${seccion.numero}. ${esc(seccion.titulo)}</h2>`;
      if (seccion.familiar) {
        const filas = this.filasFamilia()
          .map((fila) => {
            const celdas = FAMILIA_COLUMNAS.map(
              (columna) =>
                `<td style="${td}">${esc(datos[`fam_${fila.prefijo}_${columna.key}`] || '—')}</td>`,
            ).join('');
            return `<tr><td style="${tdLabel}">${esc(fila.titulo)}</td>${celdas}</tr>`;
          })
          .join('');
        const cabecera = FAMILIA_COLUMNAS.map(
          (columna) => `<th style="${tdLabel}">${esc(columna.label)}</th>`,
        ).join('');
        contenido += `<table style="border-collapse:collapse;width:100%;"><thead><tr><th style="${tdLabel}">Parentesco</th>${cabecera}</tr></thead><tbody>${filas}</tbody></table>`;
      }
      const filasCampos: string[] = [];
      for (const campo of seccion.campos) {
        if (campo.tipo === 'check' || campo.tipo === 'radio') {
          const valorActual = campo.tipo === 'check' ? '' : datos[campo.key];
          const opcionesHtml = (campo.opciones || [])
            .map((opcion) => {
              const key = opcion.key || campo.key;
              const marcado =
                campo.tipo === 'check' ? datos[key] === 'Si' : valorActual === opcion.valor;
              return `${marcado ? '☑' : '☐'} ${esc(opcion.texto)}`;
            })
            .join('&nbsp;&nbsp;&nbsp;');
          filasCampos.push(filaValor(campo.label, opcionesHtml));
          continue;
        }
        if (campo.tipo === 'select') {
          const seleccion = (campo.opciones || []).find(
            (opcion) => opcion.valor === datos[campo.key],
          );
          filasCampos.push(filaValor(campo.label, esc(seleccion?.texto || datos[campo.key])));
          continue;
        }
        filasCampos.push(filaValor(campo.label, esc(datos[campo.key])));
      }
      contenido += `<table style="border-collapse:collapse;width:100%;"><tbody>${filasCampos.join('')}</tbody></table>`;
    }

    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>Ficha Diagnóstica Socioeducativa</title></head><body style="font-family:Arial,sans-serif;color:#222;">
      <div style="background:#1a3a5c;color:#ffffff;padding:22px 18px;text-align:center;">
        <h1 style="margin:0;font-size:20pt;">FICHA DIAGNÓSTICA SOCIOEDUCATIVA</h1>
        <p style="margin:6px 0 0;font-size:11pt;">Completa todos los campos con información veraz y detallada</p>
      </div>
      <p style="font-size:12pt;margin:14px 0 4px;"><strong>Estudiante:</strong> ${nombre}</p>
      <p style="font-size:10pt;color:#555;margin:0 0 6px;">SAT Escolar · Sistema de Alerta Temprana · Generada el ${esc(new Date().toLocaleDateString('es-PE'))}</p>
      ${contenido}
      <p style="font-size:9pt;color:#666;margin-top:20px;border-top:1px solid #999;padding-top:8px;">Documento generado por SAT Escolar · Confidencial · Solo uso psicopedagógico.</p>
    </body></html>`;
  }

  private activarSeccion(section: string): void {
    if (section === 'est-inicio' || section === 'est-cuestionarios') {
      if (!this.formulario()) void this.cargarFormulario();
      if (this.historial().length === 0) void this.cargarHistorial();
      if (this.fichaCompletada() === null) void this.verificarFicha();
    }
    if (section === 'est-chat') void this.cargarChat();
    if (section === 'est-perfil') void this.cargarPerfil();
    if (section === 'ficha' && !this.fichaCargada()) void this.cargarFicha();
  }

  private async cargarFormulario(): Promise<void> {
    this.cargandoFormulario.set(true);
    try {
      const data = await this.api.get<FormularioActivo | null>(
        '/postgres/estudiantes/me/formulario-activo',
      );
      this.formulario.set(data && data.id ? data : null);
      this.respuestas.set({});
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo cargar el cuestionario.');
    } finally {
      this.cargandoFormulario.set(false);
    }
  }

  private async cargarHistorial(): Promise<void> {
    this.cargandoHistorial.set(true);
    try {
      const data = await this.api.get<HistorialCuestionario[]>(
        '/postgres/estudiantes/me/formularios/historial',
      );
      this.historial.set(Array.isArray(data) ? data : []);
    } catch {
      this.historial.set([]);
    } finally {
      this.cargandoHistorial.set(false);
    }
  }

  private async verificarFicha(): Promise<void> {
    try {
      const data = await this.api.get<{ completada?: boolean }>('/postgres/ficha-diagnostica');
      this.fichaCompletada.set(Boolean(data.completada));
    } catch {
      this.fichaCompletada.set(null);
    }
  }

  private async cargarChat(silencioso = false): Promise<void> {
    if (!silencioso) this.cargandoChat.set(true);
    try {
      const data = await this.api.get<{ mensajes?: MensajeChat[] }>('/postgres/mensajes/mios');
      this.mensajes.set(data.mensajes ?? []);
    } catch (err) {
      if (!silencioso) {
        this.mostrarError(err instanceof Error ? err.message : 'No se pudo cargar el chat.');
      }
    } finally {
      if (!silencioso) this.cargandoChat.set(false);
    }
  }

  async cargarPerfil(): Promise<void> {
    this.cargandoPerfil.set(true);
    try {
      const data = await this.api.get<{
        perfil?: PerfilEstudiante | null;
        estudiante_id?: number | null;
      }>('/postgres/estudiantes/me/perfil');
      this.perfil.set(data.perfil ?? null);
      if (data.estudiante_id) {
        try {
          const expediente = await this.api.get<HistorialExpediente>(
            `/postgres/estudiantes/${data.estudiante_id}/historial`,
          );
          this.expediente.set(expediente);
        } catch {
          this.expediente.set(null);
        }
      }
    } catch (err) {
      this.mostrarError(err instanceof Error ? err.message : 'No se pudo cargar el perfil.');
    } finally {
      this.cargandoPerfil.set(false);
    }
  }

  private prepararEliminacion(
    accion: 'chat' | 'mensaje',
    id: string | number | null,
    titulo: string,
  ): void {
    this.eliminacionAccion.set(accion);
    this.eliminacionMensajeId.set(id);
    this.eliminacionPaso.set(1);
    this.eliminacionPassword = '';
    this.eliminacionCodigo = '';
    this.eliminacionInfo.set(
      accion === 'mensaje'
        ? 'Para eliminar este mensaje verifica tu identidad con tu contraseña y un código.'
        : 'Para eliminar todo tu chat verifica tu identidad con tu contraseña y un código.',
    );
    this.eliminacionAbierta.set(true);
  }

  private mostrarError(message: string): void {
    this.notice.set('');
    this.error.set(message);
  }
}
