import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent implements OnInit, OnDestroy {
  username = '';
  password = '';
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    document.body.classList.add('login-profesional');
    if (this.auth.isLoggedIn()) {
      void this.router.navigateByUrl(this.auth.homePath());
    }
  }

  ngOnDestroy(): void {
    document.body.classList.remove('login-profesional');
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  async submit(): Promise<void> {
    if (this.loading()) return;
    if (!this.username.trim() || !this.password.trim()) {
      this.error.set('Completa usuario y contraseña.');
      return;
    }

    this.error.set('');
    this.loading.set(true);
    try {
      await this.auth.login(this.username, this.password);
      await this.router.navigateByUrl(this.auth.homePath());
    } catch (error) {
      const message =
        error instanceof TypeError
          ? 'No se pudo conectar con el servidor. Verifica que el backend esté encendido.'
          : error instanceof Error
            ? error.message
            : 'No se pudo iniciar sesión.';
      this.error.set(message);
    } finally {
      this.loading.set(false);
    }
  }
}
