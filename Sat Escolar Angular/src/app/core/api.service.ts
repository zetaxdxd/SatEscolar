import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = '/api';

  get<T>(path: string, headers: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, { headers });
  }

  post<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
    });
  }

  put<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: JSON.stringify(body),
      headers,
    });
  }

  patch<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers,
    });
  }

  delete<T>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    return this.request<T>(path, {
      method: 'DELETE',
      body: body === undefined ? undefined : JSON.stringify(body),
      headers,
    });
  }

  async getBlob(path: string, headers: Record<string, string> = {}): Promise<Blob> {
    const requestHeaders = this.headers(headers);
    const response = await fetch(`${this.base}${path}`, { headers: requestHeaders });
    if (!response.ok) {
      const text = await response.text();
      const message = this.errorMessage(response.status, text);
      if (response.status === 401 && this.isSessionError(message)) {
        this.clearSession();
      }
      throw new Error(message);
    }
    return response.blob();
  }

  private headers(extra: Record<string, string> = {}): Headers {
    const headers = new Headers();
    const token = localStorage.getItem('sat_token');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    for (const [key, value] of Object.entries(extra)) headers.set(key, value);
    return headers;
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

    if (!response.ok) {
      const message = this.errorMessage(response.status, text, data);
      if (response.status === 401 && this.isSessionError(message)) {
        this.clearSession();
      }
      throw new Error(message);
    }

    return data as T;
  }

  private errorMessage(status: number, text: string, data?: unknown): string {
    const payload =
      data ??
      (() => {
        try {
          return JSON.parse(text) as { error?: string };
        } catch {
          return { error: text.slice(0, 400) };
        }
      })();
    if (payload && typeof payload === 'object' && 'error' in payload) {
      return String((payload as { error: unknown }).error);
    }
    return `Error ${status} en la solicitud`;
  }

  private isSessionError(message: string): boolean {
    return /token|sesi[oó]n|expirad/i.test(message);
  }

  private clearSession(): void {
    localStorage.removeItem('sat_token');
    localStorage.removeItem('sat_user');
  }
}
