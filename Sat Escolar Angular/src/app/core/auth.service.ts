import { Injectable, computed, signal } from '@angular/core';
import { LoginResponse, SatRole, SatUser } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'sat_token';
  private readonly userKey = 'sat_user';
  private readonly sidebarScrollKey = 'sat_sidebar_scroll';

  readonly user = signal<SatUser | null>(this.readUser());
  readonly token = signal<string | null>(localStorage.getItem(this.tokenKey));
  readonly isLoggedIn = computed(() => Boolean(this.token() && this.user()));
  readonly role = computed<SatRole | null>(() => {
    const role = this.user()?.role;
    return this.isRole(role) ? role : null;
  });

  async login(username: string, password: string): Promise<SatUser> {
    const usuario = username.trim();
    const clave = password.trim();

    try {
      const response = await fetch('/api/auth/verificar-correo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: usuario }),
      });
      const data = (await response.json()) as { existe?: boolean; error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudo verificar el correo.');
      if (!data.existe) {
        throw new Error('El correo no está registrado en el sistema. Revisa que esté bien escrito.');
      }
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usuario, password: clave }),
    });
    const data = (await response.json()) as LoginResponse;

    if (!response.ok) {
      throw new Error(data.error || 'No se pudo iniciar sesión.');
    }

    const user: SatUser = {
      id: data.id,
      role: data.role,
      fullName: data.fullName,
      studentId: data.studentId ?? null,
      seccionId: data.seccionId ?? null,
      nivel: data.nivel ?? null,
      grado: data.grado ?? null,
      seccion: data.seccion ?? null,
      correo: data.correo || data.email,
      email: data.email || data.correo,
      esTutor: Boolean(data.esTutor),
      colegioId: data.colegioId || 1,
      colegioSlug: data.colegioSlug || null,
      colegioNombre: data.colegioNombre || null,
      esAdministradorSistema: Boolean(data.esAdministradorSistema),
      puedeGestionarCasos: Boolean(data.puedeGestionarCasos),
      puedeVerReportes: Boolean(data.puedeVerReportes),
      esResponsableToe: Boolean(data.esResponsableToe),
      psychologistId: data.psychologistId ?? null,
      psicologoTipo: data.psicologoTipo ?? null,
    };

    localStorage.setItem(this.tokenKey, data.token);
    localStorage.setItem(this.userKey, JSON.stringify(user));
    this.token.set(data.token);
    this.user.set(user);

    return user;
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    try {
      sessionStorage.removeItem(this.sidebarScrollKey);
    } catch {
      // sessionStorage puede no estar disponible.
    }
    this.token.set(null);
    this.user.set(null);
  }

  homePath(role: SatRole | null = this.role()): string {
    switch (role) {
      case 'director':
        return '/app/director/dir-inicio';
      case 'psicologo':
        return '/app/psicologo/ps-inicio';
      case 'docente':
        return '/app/docente/doc-salones';
      case 'estudiante':
        return '/app/estudiante/est-inicio';
      default:
        return '/login';
    }
  }

  roleLabel(role: SatRole | null = this.role()): string {
    switch (role) {
      case 'director':
        return 'DIRECTOR';
      case 'psicologo':
        return this.user()?.psicologoTipo === 'practicante' ? 'PSICÓLOGO PRACTICANTE' : 'PSICÓLOGO';
      case 'docente':
        return this.user()?.esTutor ? 'DOCENTE TUTOR' : 'DOCENTE';
      case 'estudiante':
        return 'ESTUDIANTE';
      default:
        return '';
    }
  }

  private readUser(): SatUser | null {
    try {
      const raw = localStorage.getItem(this.userKey);
      if (!raw) return null;
      const user = JSON.parse(raw) as SatUser;
      return user && user.role ? user : null;
    } catch {
      return null;
    }
  }

  private isRole(value: unknown): value is SatRole {
    return (
      value === 'director' ||
      value === 'psicologo' ||
      value === 'docente' ||
      value === 'estudiante'
    );
  }
}
