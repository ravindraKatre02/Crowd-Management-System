import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({ selector: 'app-shell', imports: [RouterOutlet, RouterLink, RouterLinkActive], templateUrl: './app-shell.html', styleUrl: './app-shell.scss' })
export class AppShell {
  readonly auth = inject(AuthService);
  get initials() { return (this.auth.user() || 'U').slice(0, 1).toUpperCase(); }
  get location() { return location.pathname.includes('entries') ? 'Crowd entries' : 'Overview'; }
}
