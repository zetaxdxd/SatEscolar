import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = '/api';

  get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const token = localStorage.getItem('sat_token');
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const response = await fetch(`${this.base}${path}`, { ...options, headers });
    const text = await response.text();
    let data: unknown = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: text.slice(0, 400) };
      }
    }

    if (response.status === 401) {
      localStorage.removeItem('sat_token');
      localStorage.removeItem('sat_user');
      throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
    }

    if (!response.ok) {
      const message =
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error: unknown }).error)
          : `Error ${response.status} en la solicitud`;
      throw new Error(message);
    }

    return data as T;
  }
}
