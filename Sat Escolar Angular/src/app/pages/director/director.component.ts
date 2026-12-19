import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

interface Seccion {
  id: number;
  nombre?: string;
  nivel?: string;
  grado?: string;
  letra?: string;
  dia_tutoria?: number | null;
}

interface DocenteSeccion {
  seccion_id?: number;
  seccion?: string;
  asignaturas?: { id?: number; nombre?: string }[];
}

interface Docente {
  id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  es_tutor?: boolean;
  activo?: boolean;
  secciones?: DocenteSeccion[];
}

interface Psicologo {
  id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  codigo?: string;
  tipo?: string;
  activo?: boolean;
}

interface Estudiante {
  id: number;
  nombres?: string;
  apellidos?: string;
  correo?: string;
  seccion?: string;
  seccion_id?: number;
  grado?: string;
  letra?: string;
  nivel?: string;
  activo?: boolean;
}

interface Auditoria {
  fecha?: string;
  usuario_correo?: string;
  usuario_id?: number;
  rol?: string;
  accion?: string;
  estudiante_nombre?: string;
  estudiante_id?: number;
  detalle?: string;
}

interface DashboardData {
  incidencias?: { pendientes?: number };
}

interface CursoDocente {
  seccionId: number;
  seccionTexto: string;
  nombres: string[];
}

interface GrupoEstudiantes {
  seccion: string;
  total: number;
  activos: number;
  inactivos: number;
  estudiantes: Estudiante[];
}

interface RespuestaSolicitud {
  mensaje?: string;
  codigoDemo?: string;
}

interface RespuestaVerificacion {
  mensaje?: string;
}

@Component({
  selector: 'app-director',
  imports: [FormsModule, RouterLink],
  templateUrl: './director.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DirectorComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private routeSub?: Subscription;

  readonly section = signal('dir-inicio');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly docentes = signal<Docente[]>([]);
  readonly psicologos = signal<Psicologo[]>([]);
  readonly estudiantes = signal<Estudiante[]>([]);
  readonly secciones = signal<Seccion[]>([]);
  readonly auditoria = signal<Auditoria[]>([]);
  readonly alertasPendientes = signal(0);
  readonly cursosDocente = signal<CursoDocente[]>([]);
  readonly selectedSeccion = signal<string | null>(null);
  readonly docenteOtp = signal(false);
  readonly docenteCorreo = signal('');
  readonly docenteCodigoDemo = signal('');
  readonly psicologoOtp = signal(false);
  readonly psicologoCorreo = signal('');
  readonly psicologoCodigoDemo = signal('');
  readonly incBusqueda = signal('');
  readonly incEstudiante = signal<Estudiante | null>(null);

  readonly stats = computed(() => ({
    docentes: this.docentes().length,
    estudiantes: this.estudiantes().length,
    secciones: this.secciones().length,
    alertas: this.alertasPendientes(),
  }));

  readonly gruposEstudiantes = computed<GrupoEstudiantes[]>(() => {
    const grupos = new Map<string, Estudiante[]>();
    for (const estudiante of this.estudiantes()) {
      const nombre = estudiante.seccion || 'Sin sección';
      const lista = grupos.get(nombre) ?? [];
      lista.push(estudiante);
      grupos.set(nombre, lista);
    }
    return [...grupos.entries()]
      .map(([seccion, lista]) => {
        const activos = lista.filter((item) => item.activo).length;
        return {
          seccion,
          total: lista.length,
          activos,
          inactivos: lista.length - activos,
          estudiantes: lista,
        };
      })
      .sort((a, b) => a.seccion.localeCompare(b.seccion, 'es'));
  });

  readonly estudiantesSeleccionados = computed(() => {
    const nombre = this.selectedSeccion();
    if (!nombre) return [];
    return this.estudiantes().filter((item) => (item.seccion || 'Sin sección') === nombre);
  });

  readonly sugerenciasIncidencia = computed(() => {
    if (this.incEstudiante()) return [];
    const query = this.incBusqueda().trim().toLowerCase();
    if (query.length < 2) return [];
    return this.estudiantes()
      .filter((item) => `${item.nombres ?? ''} ${item.apellidos ?? ''}`.toLowerCase().includes(query))
      .slice(0, 8);
  });

  docente = {
    nombres: '',
    apellidos: '',
    correo: '',
    password: '',
    confirm: '',
    esTutor: false,
    seccionId: '',
    curso: '',
  };
  docenteCodigo = '';

  psicologo = {
    nombres: '',
    apellidos: '',
    correo: '',
    password: '',
    confirm: '',
  };
  psicologicoCodigo = '';

  auditoriaFiltro = {
    accion: '',
    estudianteId: '',
  };

  incidencia = {
    tipo: '',
    descripcion: '',
    observacion: '',
    derivarA: '',
    motivo: '',
  };

  readonly dias = [
    { value: '', label: 'Sin día' },
    { value: 1, label: 'Lunes' },
    { value: 2, label: 'Martes' },
    { value: 3, label: 'Miércoles' },
    { value: 4, label: 'Jueves' },
    { value: 5, label: 'Viernes' },
    { value: 6, label: 'Sábado' },
  ];

  readonly tiposIncidencia = [
    { value: 'tardanza_reiterada', label: 'Tardanza reiterada' },
    { value: 'falta_injustificada', label: 'Falta injustificada' },
    { value: 'agresion', label: 'Agresión' },
    { value: 'vandalismo', label: 'Vandalismo' },
    { value: 'consumo_sospecha', label: 'Consumo sospecha' },
    { value: 'desinteres', label: 'Desinterés' },
    { value: 'otro', label: 'Otro' },
  ];

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      this.section.set(params.get('section') || 'dir-inicio');
      if (this.loading()) {
        void this.cargarTodo();
      } else {
        void this.cargarSeccion();
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  nombreDocente(docente: Docente): string {
    return `${docente.nombres ?? ''} ${docente.apellidos ?? ''}`.trim() || `Docente #${docente.id}`;
  }

  nombreEstudiante(estudiante?: Estudiante | null): string {
    if (!estudiante) return '';
    return `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.trim();
  }

  nombreSeccion(seccion: Seccion): string {
    return seccion.nombre || `${seccion.grado ?? ''} ${seccion.letra ?? ''}`.trim();
  }

  nombresAsignaturas(seccion: DocenteSeccion): string {
    return (seccion.asignaturas ?? []).map((item) => item.nombre).filter(Boolean).join(', ');
  }

  seccionEstudiante(estudiante: Estudiante): string {
    return estudiante.seccion || `${estudiante.grado ?? ''} ${estudiante.letra ?? ''}`.trim() || 'Sin sección';
  }

  fechaAuditoria(valor?: string): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime())
      ? valor.slice(0, 16).replace('T', ' ')
      : fecha.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }

  agregarCurso(): void {
    const seccionId = Number(this.docente.seccionId);
    const seccion = this.secciones().find((item) => item.id === seccionId);
    const nombreCurso = this.docente.curso.trim();
    if (!seccion) {
      this.error.set('Selecciona una sección para el curso.');
      return;
    }
    if (!nombreCurso) {
      this.error.set('Escribe el nombre del curso.');
      return;
    }
    this.error.set('');
    const actuales = this.cursosDocente();
    const existente = actuales.find((item) => item.seccionId === seccionId);
    if (existente) {
      if (!existente.nombres.includes(nombreCurso)) {
        this.cursosDocente.set(
          actuales.map((item) =>
            item.seccionId === seccionId ? { ...item, nombres: [...item.nombres, nombreCurso] } : item,
          ),
        );
      }
    } else {
      this.cursosDocente.set([
        ...actuales,
        {
          seccionId,
          seccionTexto: this.nombreSeccion(seccion),
          nombres: [nombreCurso],
        },
      ]);
    }
    this.docente.curso = '';
  }

  quitarCurso(index: number): void {
    this.cursosDocente.update((items) => items.filter((_, posicion) => posicion !== index));
  }

  async solicitarCodigoDocente(): Promise<void> {
    const error = this.validarDocente();
    if (error) {
      this.error.set(error);
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<RespuestaSolicitud>('/verification/solicitar', {
        email: this.docente.correo.trim(),
        tipo: 'docente',
        datos: {
          nombres: this.docente.nombres.trim(),
          apellidos: this.docente.apellidos.trim(),
          correo: this.docente.correo.trim(),
          password: this.docente.password,
          esTutor: this.docente.esTutor,
          tipo: 'docente',
          secciones: this.cursosDocente().map((curso) => ({
            seccionId: curso.seccionId,
            asignaturasNuevas: curso.nombres,
          })),
        },
      });
      this.docenteOtp.set(true);
      this.docenteCorreo.set(this.docente.correo.trim());
      this.docenteCodigoDemo.set(respuesta.codigoDemo ?? '');
      if (respuesta.codigoDemo) this.docenteCodigo = respuesta.codigoDemo;
      this.notice.set(respuesta.mensaje || 'Código enviado al correo del docente.');
    });
  }

  async verificarDocente(): Promise<void> {
    if (!this.docenteCodigo.trim()) {
      this.error.set('Ingresa el código de verificación.');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<RespuestaVerificacion>('/verification/verificar', {
        email: this.docenteCorreo(),
        codigo: this.docenteCodigo.trim(),
      });
      this.notice.set(respuesta.mensaje || 'Docente registrado correctamente.');
      this.limpiarDocente();
      await this.cargarDocentes();
      await this.cargarEstudiantes();
    });
  }

  async resetearPassword(docente: Docente): Promise<void> {
    const password = window.prompt(
      `Nueva contraseña para ${this.nombreDocente(docente)} (8+ caracteres, mayúscula, minúscula y número):`,
    );
    if (!password) return;
    const error = this.validarPassword(password);
    if (error) {
      this.error.set(error);
      return;
    }
    await this.ejecutar(async () => {
      await this.api.put(`/admin/docentes/${docente.id}/password`, { password });
      this.notice.set('Contraseña actualizada.');
    });
  }

  async cambiarTutor(docente: Docente): Promise<void> {
    await this.ejecutar(async () => {
      await this.api.put(`/admin/docentes/${docente.id}/tutor`, { esTutor: !docente.es_tutor });
      this.notice.set(docente.es_tutor ? 'Se retiró el rol de tutor.' : 'Docente marcado como tutor.');
      await this.cargarDocentes();
    });
  }

  async eliminarDocente(docente: Docente): Promise<void> {
    if (!window.confirm(`¿Eliminar a ${this.nombreDocente(docente)}? Esta acción no se puede deshacer.`)) {
      return;
    }
    await this.ejecutar(async () => {
      await this.api.delete(`/admin/docentes/${docente.id}`);
      this.notice.set('Docente eliminado.');
      await this.cargarDocentes();
      await this.cargarEstudiantes();
    });
  }

  async solicitarCodigoPsicologo(): Promise<void> {
    const error = this.validarPsicologo();
    if (error) {
      this.error.set(error);
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<RespuestaSolicitud>('/verification/solicitar', {
        email: this.psicologo.correo.trim(),
        tipo: 'psicologo',
        datos: {
          nombres: this.psicologo.nombres.trim(),
          apellidos: this.psicologo.apellidos.trim(),
          correo: this.psicologo.correo.trim(),
          password: this.psicologo.password,
          tipo: 'psicologo',
        },
      });
      this.psicologoOtp.set(true);
      this.psicologoCorreo.set(this.psicologo.correo.trim());
      this.psicologoCodigoDemo.set(respuesta.codigoDemo ?? '');
      if (respuesta.codigoDemo) this.psicologicoCodigo = respuesta.codigoDemo;
      this.notice.set(respuesta.mensaje || 'Código enviado al correo del psicólogo.');
    });
  }

  async verificarPsicologo(): Promise<void> {
    if (!this.psicologicoCodigo.trim()) {
      this.error.set('Ingresa el código de verificación.');
      return;
    }
    await this.ejecutar(async () => {
      const respuesta = await this.api.post<RespuestaVerificacion>('/verification/verificar', {
        email: this.psicologoCorreo(),
        codigo: this.psicologicoCodigo.trim(),
      });
      this.notice.set(respuesta.mensaje || 'Psicólogo registrado correctamente.');
      this.limpiarPsicologo();
      await this.cargarPsicologos();
    });
  }

  seleccionarSeccion(nombre: string): void {
    this.selectedSeccion.set(nombre);
  }

  volverSecciones(): void {
    this.selectedSeccion.set(null);
  }

  onIncidenciaBusqueda(valor: string): void {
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
      await this.cargarEstudiantes();
    });
  }

  async guardarDiaTutoria(seccion: Seccion, value: number | string | null): Promise<void> {
    const dia = value === '' || value === null ? null : Number(value);
    try {
      await this.api.put(`/admin/secciones/${seccion.id}/dia-tutoria`, { diaTutoria: dia });
      this.secciones.update((items) =>
        items.map((item) => (item.id === seccion.id ? { ...item, dia_tutoria: dia } : item)),
      );
      this.notice.set('Día de tutoría guardado.');
    } catch (error) {
      this.error.set(this.mensajeError(error));
      await this.cargarSecciones();
    }
  }

  async cargarAuditoria(): Promise<void> {
    try {
      const params = new URLSearchParams({ limite: '100' });
      if (this.auditoriaFiltro.accion) params.set('accion', this.auditoriaFiltro.accion);
      if (this.auditoriaFiltro.estudianteId) {
        params.set('estudiante_id', this.auditoriaFiltro.estudianteId);
      }
      this.auditoria.set(await this.api.get<Auditoria[]>(`/admin/auditoria?${params.toString()}`));
    } catch (error) {
      this.auditoria.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarTodo(): Promise<void> {
    this.loading.set(true);
    this.notice.set('');
    this.error.set('');
    try {
      await Promise.all([
        this.cargarSecciones(),
        this.cargarDocentes(),
        this.cargarPsicologos(),
        this.cargarEstudiantes(),
      ]);
      await this.cargarResumen();
      await this.cargarSeccion();
    } catch (error) {
      this.error.set(this.mensajeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async cargarSeccion(): Promise<void> {
    if (this.section() === 'dir-auditoria') {
      await this.cargarAuditoria();
    }
  }

  private async cargarResumen(): Promise<void> {
    try {
      const dashboard = await this.api.get<DashboardData>('/postgres/dashboard');
      this.alertasPendientes.set(dashboard.incidencias?.pendientes ?? 0);
    } catch {
      this.alertasPendientes.set(0);
    }
  }

  private async cargarSecciones(): Promise<void> {
    try {
      const data = await this.api.get<Seccion[]>('/postgres/secciones');
      this.secciones.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarDocentes(): Promise<void> {
    try {
      const data = await this.api.get<Docente[]>('/admin/docentes');
      this.docentes.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.docentes.set([]);
      this.error.set(this.mensajeError(error));
    }
  }

  private async cargarPsicologos(): Promise<void> {
    try {
      const data = await this.api.get<Psicologo[]>('/admin/psicologos');
      this.psicologos.set(Array.isArray(data) ? data : []);
    } catch (error) {
      this.psicologos.set([]);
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

  private validarDocente(): string | null {
    if (!this.docente.nombres.trim() || !this.docente.apellidos.trim() || !this.docente.correo.trim()) {
      return 'Completa nombres, apellidos y correo del docente.';
    }
    if (!this.docente.correo.includes('@')) return 'Ingresa un correo válido.';
    const passwordError = this.validarPassword(this.docente.password);
    if (passwordError) return passwordError;
    if (this.docente.password !== this.docente.confirm) return 'Las contraseñas no coinciden.';
    if (!this.cursosDocente().length) return 'Agrega al menos un curso o sección.';
    return null;
  }

  private validarPsicologo(): string | null {
    if (!this.psicologo.nombres.trim() || !this.psicologo.apellidos.trim() || !this.psicologo.correo.trim()) {
      return 'Completa nombres, apellidos y correo del psicólogo.';
    }
    if (!this.psicologo.correo.includes('@')) return 'Ingresa un correo válido.';
    const passwordError = this.validarPassword(this.psicologo.password);
    if (passwordError) return passwordError;
    if (this.psicologo.password !== this.psicologo.confirm) return 'Las contraseñas no coinciden.';
    return null;
  }

  private validarPassword(password: string): string | null {
    if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (!/[A-Z]/.test(password)) return 'La contraseña debe incluir una mayúscula.';
    if (!/[a-z]/.test(password)) return 'La contraseña debe incluir una minúscula.';
    if (!/[0-9]/.test(password)) return 'La contraseña debe incluir un número.';
    return null;
  }

  private limpiarDocente(): void {
    this.docente = {
      nombres: '',
      apellidos: '',
      correo: '',
      password: '',
      confirm: '',
      esTutor: false,
      seccionId: '',
      curso: '',
    };
    this.cursosDocente.set([]);
    this.docenteCodigo = '';
    this.docenteOtp.set(false);
    this.docenteCodigoDemo.set('');
  }

  private limpiarPsicologo(): void {
    this.psicologo = { nombres: '', apellidos: '', correo: '', password: '', confirm: '' };
    this.psicologicoCodigo = '';
    this.psicologoOtp.set(false);
    this.psicologoCodigoDemo.set('');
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
