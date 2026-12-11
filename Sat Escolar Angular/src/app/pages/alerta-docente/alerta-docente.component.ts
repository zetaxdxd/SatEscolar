import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';

interface PasoProtocolo {
  accion: string;
  responsable?: string;
}

interface CategoriaProtocolo {
  codigo: string;
  nombre: string;
  descripcion?: string;
  pasos?: PasoProtocolo[];
}

interface EstudiantePublico {
  id: number;
  nombres: string;
  apellidos: string;
  nivel?: string;
  seccion?: string;
}

interface ColegioPublico {
  id: number;
  nombre: string;
  slug: string;
  color_primario?: string;
  color_secundario?: string;
}

interface RespuestaColegio {
  colegio: ColegioPublico;
  configuracion?: { alerta_publica_activa?: boolean };
  protocolo?: { categorias?: CategoriaProtocolo[] };
}

interface ArchivoAdjunto {
  nombre: string;
  tipo: string;
  base64: string;
}

interface RespuestaAlerta {
  mensaje?: string;
  codigo_caso?: string | null;
}

function fechaHoy(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-alerta-docente',
  templateUrl: './alerta-docente.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertaDocenteComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly cargando = signal(true);
  readonly errorCarga = signal('');
  readonly habilitado = signal(true);
  readonly colegio = signal<ColegioPublico | null>(null);
  readonly categorias = signal<CategoriaProtocolo[]>([]);
  readonly pasos = signal<PasoProtocolo[]>([]);
  readonly categoria = signal('');
  readonly avisoCategoria = signal('');

  readonly busqueda = signal('');
  readonly resultados = signal<EstudiantePublico[]>([]);
  readonly buscando = signal(false);
  readonly resultadosError = signal('');
  readonly mostrarResultados = signal(false);
  readonly estudiante = signal<EstudiantePublico | null>(null);

  readonly docenteNombre = signal('');
  readonly docenteCorreo = signal('');
  readonly fechaIncidencia = signal(fechaHoy());
  readonly gravedad = signal('media');
  readonly descripcion = signal('');
  readonly lugar = signal('');
  readonly testigos = signal('');
  readonly acciones = signal('');
  readonly requiereDenuncia = signal('false');

  readonly archivos = signal<ArchivoAdjunto[]>([]);
  readonly enviando = signal(false);
  readonly mensaje = signal('');
  readonly mensajeTipo = signal<'ok' | 'err'>('err');
  readonly exito = signal(false);
  readonly exitoMensaje = signal('');
  readonly exitoCodigo = signal<string | null>(null);

  readonly colorPrimario = computed(() => this.colegio()?.color_primario || '#063b91');
  readonly colorSecundario = computed(() => this.colegio()?.color_secundario || '#f2b51d');

  private slug = '';
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.slug = this.route.snapshot.paramMap.get('slug') || '';
    void this.cargar();
  }

  seleccionarCategoria(codigo: string): void {
    this.categoria.set(codigo);
    if (String(codigo).includes('sexual')) {
      this.avisoCategoria.set(
        'Este reporte se deriva directamente a Dirección y no abre un caso clínico de psicología. Si hay peligro inmediato, llama a emergencias.',
      );
    } else {
      this.avisoCategoria.set('');
    }
  }

  onBusqueda(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    this.busqueda.set(valor);
    if (this.temporizador) clearTimeout(this.temporizador);
    const termino = valor.trim();
    if (termino.length < 3) {
      this.mostrarResultados.set(false);
      this.resultados.set([]);
      return;
    }
    this.temporizador = setTimeout(() => void this.buscar(termino), 260);
  }

  elegirEstudiante(estudiante: EstudiantePublico): void {
    this.estudiante.set(estudiante);
    this.busqueda.set('');
    this.mostrarResultados.set(false);
    this.resultados.set([]);
  }

  quitarEstudiante(): void {
    this.estudiante.set(null);
  }

  async onArchivos(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const disponibles = Math.max(0, 3 - this.archivos().length);
    const nuevos = Array.from(input.files ?? []).slice(0, disponibles);
    for (const archivo of nuevos) {
      if (archivo.size > 3 * 1024 * 1024) {
        this.mostrarMensaje('Cada archivo debe pesar menos de 3 MB.', 'err');
        continue;
      }
      const base64 = await this.leerBase64(archivo);
      this.archivos.update((lista) => [
        ...lista,
        { nombre: archivo.name, tipo: archivo.type || 'application/octet-stream', base64 },
      ]);
    }
    input.value = '';
  }

  quitarArchivo(indice: number): void {
    this.archivos.update((lista) => lista.filter((_, i) => i !== indice));
  }

  async enviar(event: Event): Promise<void> {
    event.preventDefault();
    this.mensaje.set('');
    if (!this.estudiante()) {
      this.mostrarMensaje('Selecciona al estudiante.', 'err');
      return;
    }
    if (!this.categoria()) {
      this.mostrarMensaje('Selecciona la categoría del protocolo.', 'err');
      return;
    }
    if (!this.docenteNombre().trim()) {
      this.mostrarMensaje('Ingresa tu nombre y apellido.', 'err');
      return;
    }
    if (this.descripcion().trim().length < 10) {
      this.mostrarMensaje('Describe lo ocurrido con al menos 10 caracteres.', 'err');
      return;
    }

    this.enviando.set(true);
    try {
      const data = await this.api.post<RespuestaAlerta>(
        `/public/colegios/${encodeURIComponent(this.slug)}/alertas`,
        {
          estudianteId: this.estudiante()?.id,
          categoriaCodigo: this.categoria(),
          descripcion: this.descripcion().trim(),
          docenteNombre: this.docenteNombre().trim(),
          docenteCorreo: this.docenteCorreo().trim(),
          fechaIncidencia: this.fechaIncidencia() || null,
          gravedad: this.gravedad(),
          lugar: this.lugar().trim(),
          testigos: this.testigos().trim(),
          acciones: this.acciones().trim(),
          requiereDenuncia: this.requiereDenuncia() === 'true',
          archivos: this.archivos(),
        },
      );
      this.exitoMensaje.set(data.mensaje || 'La alerta fue registrada.');
      this.exitoCodigo.set(data.codigo_caso || null);
      this.exito.set(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      this.mostrarMensaje(
        err instanceof Error ? err.message : 'No se pudo registrar la alerta.',
        'err',
      );
    } finally {
      this.enviando.set(false);
    }
  }

  reiniciar(): void {
    this.categoria.set('');
    this.avisoCategoria.set('');
    this.busqueda.set('');
    this.resultados.set([]);
    this.resultadosError.set('');
    this.mostrarResultados.set(false);
    this.estudiante.set(null);
    this.fechaIncidencia.set(fechaHoy());
    this.gravedad.set('media');
    this.descripcion.set('');
    this.lugar.set('');
    this.testigos.set('');
    this.acciones.set('');
    this.requiereDenuncia.set('false');
    this.archivos.set([]);
    this.mensaje.set('');
    this.exito.set(false);
    this.exitoMensaje.set('');
    this.exitoCodigo.set(null);
    this.precargarDocente();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  @HostListener('document:click', ['$event'])
  cerrarResultados(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.sat-alerta-search')) this.mostrarResultados.set(false);
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set('');
    try {
      const data = await this.api.get<RespuestaColegio>(
        `/public/colegios/${encodeURIComponent(this.slug)}`,
      );
      this.colegio.set(data.colegio);
      const categorias = data.protocolo?.categorias ?? [];
      this.categorias.set(categorias);
      this.pasos.set(categorias[0]?.pasos ?? []);
      document.title = `Alerta docente · ${data.colegio.nombre}`;
      if (data.configuracion?.alerta_publica_activa === false) {
        this.habilitado.set(false);
      } else {
        this.precargarDocente();
        this.fechaIncidencia.set(fechaHoy());
      }
    } catch (err) {
      this.colegio.set(null);
      this.habilitado.set(false);
      this.errorCarga.set(
        err instanceof Error ? err.message : 'No se pudo cargar el formulario.',
      );
    } finally {
      this.cargando.set(false);
    }
  }

  private async buscar(termino: string): Promise<void> {
    this.buscando.set(true);
    this.resultadosError.set('');
    try {
      const data = await this.api.get<EstudiantePublico[]>(
        `/public/colegios/${encodeURIComponent(this.slug)}/estudiantes?q=${encodeURIComponent(termino)}`,
      );
      this.resultados.set(Array.isArray(data) ? data : []);
      this.mostrarResultados.set(true);
    } catch (err) {
      this.resultados.set([]);
      this.resultadosError.set(
        err instanceof Error ? err.message : 'No se pudo buscar estudiantes.',
      );
      this.mostrarResultados.set(true);
    } finally {
      this.buscando.set(false);
    }
  }

  private precargarDocente(): void {
    try {
      const raw = localStorage.getItem('sat_user');
      if (!raw) return;
      const user = JSON.parse(raw) as {
        role?: string;
        fullName?: string;
        email?: string;
        correo?: string;
      };
      if (user.role === 'docente') {
        this.docenteNombre.set(user.fullName || '');
        this.docenteCorreo.set(user.email || user.correo || '');
      }
    } catch {
      // localStorage puede no estar disponible.
    }
  }

  private leerBase64(archivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(archivo);
    });
  }

  private mostrarMensaje(texto: string, tipo: 'ok' | 'err'): void {
    this.mensaje.set(texto);
    this.mensajeTipo.set(tipo);
  }
}
