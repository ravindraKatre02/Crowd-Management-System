import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export const API_BASE = 'https://hiring-dev.internal.kloudspot.com';
export interface LoginResponse { token?: string; accessToken?: string; jwt?: string; user?: { name?: string; email?: string }; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly token = signal<string | null>(localStorage.getItem('crowd_token'));
  readonly user = signal<string | null>(localStorage.getItem('crowd_user'));

  async login(email: string, password: string): Promise<void> {
    const response = await firstValueFrom(this.http.post<LoginResponse>(`${API_BASE}/api/auth/login`, { email, password }));
    const token = response.token ?? response.accessToken ?? response.jwt;
    if (!token) throw new Error('The login response did not contain a JWT token.');
    localStorage.setItem('crowd_token', token);
    localStorage.setItem('crowd_user', response.user?.name ?? response.user?.email ?? email);
    this.token.set(token);
    this.user.set(response.user?.name ?? response.user?.email ?? email);
  }

  logout() { localStorage.removeItem('crowd_token'); localStorage.removeItem('crowd_user'); this.token.set(null); this.user.set(null); window.location.href = '/login'; }
}
