export type SatRole = 'director' | 'psicologo' | 'docente' | 'estudiante';

export interface SatUser {
  id: number;
  role: SatRole | string;
  fullName: string;
  studentId?: number | null;
  seccionId?: number | null;
  nivel?: string | null;
  grado?: string | null;
  seccion?: string | null;
  correo?: string;
  email?: string;
  esTutor?: boolean;
  colegioId?: number;
  colegioSlug?: string | null;
  colegioNombre?: string | null;
  esAdministradorSistema?: boolean;
  puedeGestionarCasos?: boolean;
  puedeVerReportes?: boolean;
  esResponsableToe?: boolean;
  psychologistId?: number | null;
  psicologoTipo?: string | null;
}

export interface LoginResponse {
  token: string;
  id: number;
  role: SatRole;
  fullName: string;
  studentId?: number | null;
  seccionId?: number | null;
  nivel?: string | null;
  grado?: string | null;
  seccion?: string | null;
  correo?: string;
  email?: string;
  esTutor?: boolean;
  colegioId?: number;
  colegioSlug?: string | null;
  colegioNombre?: string | null;
  esAdministradorSistema?: boolean;
  puedeGestionarCasos?: boolean;
  puedeVerReportes?: boolean;
  esResponsableToe?: boolean;
  psychologistId?: number | null;
  psicologoTipo?: string | null;
  error?: string;
}
