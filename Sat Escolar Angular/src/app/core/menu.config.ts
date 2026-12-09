import { SatRole } from './models';

export interface MenuItem {
  label: string;
  route: string;
  icon: string;
  tutorOnly?: boolean;
}

export const MENU: Record<SatRole, MenuItem[]> = {
  director: [
    {
      label: 'Inicio',
      route: '/app/director/dir-inicio',
      icon: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9"/>',
    },
    {
      label: 'Docentes',
      route: '/app/director/dir-docentes',
      icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    },
    {
      label: 'Psicólogos',
      route: '/app/director/dir-psicologos',
      icon: '<path d="M20 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M12 11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2Z"/><circle cx="12" cy="7" r="2"/>',
    },
    {
      label: 'Estudiantes',
      route: '/app/director/dir-estudiantes',
      icon: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/>',
    },
    {
      label: 'Casos y derivaciones',
      route: '/app/casos',
      icon: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
    },
    {
      label: 'Panel institucional',
      route: '/app/panel',
      icon: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    },
    {
      label: 'Notificaciones',
      route: '/app/notificaciones',
      icon: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    },
    {
      label: 'Incidencia',
      route: '/app/director/incidencia',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
    },
    {
      label: 'Auditoría',
      route: '/app/director/dir-auditoria',
      icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    },
  ],
  psicologo: [
    {
      label: 'Inicio',
      route: '/app/psicologo/ps-inicio',
      icon: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9"/>',
    },
    {
      label: 'Respuestas',
      route: '/app/psicologo/ps-respuestas',
      icon: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    },
    {
      label: 'Formularios',
      route: '/app/psicologo/ps-formularios',
      icon: '<path d="M15 4H7a2 2 0 0 0-2 2v13l4-2 3 2 3 2 3-2 3 2V9Z"/><path d="M9.5 11.5 11 13l3.5-3.5"/>',
    },
    {
      label: 'Tests Validados',
      route: '/app/psicologo/ps-tests-validados',
      icon: '<path d="M9 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/><path d="M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"/><path d="M12 12h4"/><path d="M12 16h4"/><path d="M8 12h.01"/><path d="M8 16h.01"/>',
    },
    {
      label: 'Alertas de riesgo',
      route: '/app/psicologo/ps-alertas',
      icon: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    },
    {
      label: 'Chat anónimo',
      route: '/app/psicologo/ps-chat',
      icon: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
    },
    {
      label: 'Seguimiento',
      route: '/app/psicologo/ps-seguimiento',
      icon: '<path d="M4 20V10M10 20V4M16 20v-7M4 20h16"/>',
    },
    {
      label: 'Predicciones IA',
      route: '/app/psicologo/ps-predicciones',
      icon: '<path d="M12 2a10 10 0 1 0 10 10H12V2Z"/><path d="M20.66 7A10 10 0 0 0 14 2v6h6.66Z" opacity=".7"/>',
    },
    {
      label: 'Derivaciones',
      route: '/app/psicologo/ps-derivaciones',
      icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11v-6a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2v6"/><polyline points="9 11 12 14 15 11"/>',
    },
    {
      label: 'Expediente',
      route: '/app/psicologo/ps-expediente',
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    },
    {
      label: 'Documentación',
      route: '/app/psicologo/ps-documentacion',
      icon: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    },
    {
      label: 'Incidencias',
      route: '/app/psicologo/ps-incidencias',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    },
    {
      label: 'Casos y derivaciones',
      route: '/app/casos',
      icon: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>',
    },
    {
      label: 'Panel institucional',
      route: '/app/panel',
      icon: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    },
    {
      label: 'Notificaciones',
      route: '/app/notificaciones',
      icon: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    },
  ],
  docente: [
    {
      label: 'Inicio',
      route: '/app/docente/doc-salones',
      icon: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9"/>',
    },
    {
      label: 'Notas',
      route: '/app/docente/doc-notas',
      icon: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    },
    {
      label: 'Cuestionarios',
      route: '/app/docente/doc-cuestionarios',
      icon: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    },
    {
      label: 'Evidencias',
      route: '/app/docente/doc-evidencias',
      icon: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
    },
    {
      label: 'Registrar estudiante',
      route: '/app/docente/doc-tutoria',
      icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      tutorOnly: true,
    },
    {
      label: 'Asistencias',
      route: '/app/docente/doc-asistencias',
      icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/>',
    },
    {
      label: 'Incidencia',
      route: '/app/docente/incidencia',
      icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
    },
    {
      label: 'Notificaciones',
      route: '/app/notificaciones',
      icon: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    },
  ],
  estudiante: [
    {
      label: 'Inicio',
      route: '/app/estudiante/est-inicio',
      icon: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9"/>',
    },
    {
      label: 'Cuestionarios',
      route: '/app/estudiante/est-cuestionarios',
      icon: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    },
    {
      label: 'Reporte anónimo',
      route: '/app/estudiante/reporte',
      icon: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    },
    {
      label: 'Chat anónimo',
      route: '/app/estudiante/est-chat',
      icon: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
    },
    {
      label: 'Mi perfil',
      route: '/app/estudiante/est-perfil',
      icon: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    },
    {
      label: 'Ficha Diagnóstica',
      route: '/app/estudiante/ficha',
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    },
    {
      label: 'Notificaciones',
      route: '/app/notificaciones',
      icon: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    },
  ],
};
