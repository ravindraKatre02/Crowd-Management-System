import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({ selector: 'app-login', imports: [FormsModule], templateUrl: './login.html', styleUrl: './login.scss' })
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  email = '';
  password = '';
  showPassword = false;
  loading = false;
  error = '';

  async submit(): Promise<void> {
    this.loading = true;
    this.error = '';
    try { await this.auth.login(this.email, this.password); await this.router.navigateByUrl('/overview'); }
    catch { this.error = 'Unable to sign in. Check your credentials or try again later.'; }
    finally { this.loading = false; }
  }
}
