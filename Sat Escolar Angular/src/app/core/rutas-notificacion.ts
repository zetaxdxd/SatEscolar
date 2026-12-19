import { SatRole } from './models';

export interface DestinoNotificacion {
  ruta: string;
  queryParams?: Record<string, string | number>;
}

interface NotificacionRuteable {
  tipo?: string;
  incidencia_id?: number | string | null;
  estudiante_id?: number | string | null;
}

/** Pantalla a la que lleva una notificación según su tipo y el rol de quien la ve. */
export function destinoNotificacion(
  role: SatRole | null | undefined,
  notificacion: NotificacionRuteable,
): DestinoNotificacion | null {
  const tipo = String(notificacion.tipo || '');
  const incidencia = Number(notificacion.incidencia_id) || null;
  const estudiante = Number(notificacion.estudiante_id) || null;

  if (role === 'psicologo') {
    if (tipo.startsWith('incidencia') || tipo === 'alerta_protocolo' || tipo === 'alerta_docente') {
      return {
        ruta: '/app/psicologo/ps-incidencias',
        queryParams: incidencia ? { ambito: 'todas', incidencia } : { ambito: 'todas' },
      };
    }
    if (tipo.startsWith('alerta')) return { ruta: '/app/psicologo/ps-alertas' };
    if (tipo === 'derivacion' || tipo === 'derivacion_externa') return { ruta: '/app/psicologo/ps-derivaciones' };
    if (tipo.startsWith('caso')) {
      return {
        ruta: '/app/psicologo/ps-seguimiento',
        queryParams: estudiante ? { estudiante } : undefined,
      };
    }
    if (tipo === 'cuestionario') return { ruta: '/app/psicologo/ps-respuestas' };
    return null;
  }

  if (role === 'director') {
    if (tipo === 'alerta_riesgo' || tipo === 'rendimiento') {
      return { ruta: '/app/panel', queryParams: { tab: tipo === 'rendimiento' ? 'rendimiento' : 'alertas' } };
    }
    if (tipo.startsWith('incidencia') || tipo.startsWith('caso') || tipo.startsWith('derivacion') || tipo.startsWith('alerta')) {
      return { ruta: '/app/casos' };
    }
    return null;
  }

  if (role === 'docente') {
    if (tipo === 'cuestionario') return { ruta: '/app/docente/doc-cuestionarios' };
    if (tipo === 'rendimiento') return { ruta: '/app/docente/doc-notas' };
    if (tipo.startsWith('incidencia') || tipo.startsWith('derivacion')) return { ruta: '/app/docente/incidencia' };
    return null;
  }

  if (role === 'estudiante') {
    if (tipo === 'cuestionario') return { ruta: '/app/estudiante/est-cuestionarios' };
    return null;
  }

  return null;
}
