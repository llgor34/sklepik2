import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { safeReturnUrl } from '@core/auth/return-url';
import { Session } from '@core/auth/session';
import { toAppError } from '@core/errors/to-app-error';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { loginErrorMessage } from './login-messages';

@Component({
  imports: [ButtonDirective, InputText, Message, ReactiveFormsModule],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly usernameField = viewChild.required<ElementRef<HTMLInputElement>>('username');
  private readonly passwordField = viewChild.required<ElementRef<HTMLInputElement>>('password');

  /** Query parameter, bound by the router. */
  readonly returnUrl = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.pattern(/\S/)],
    password: ['', Validators.required],
  });
  protected readonly notice = this.session.notice;
  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  protected readonly revealed = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.form.controls.username.addValidators(Validators.required);
    afterNextRender(() => this.usernameField().nativeElement.focus());
  }

  protected missing(name: 'username' | 'password'): boolean {
    return this.submitted() && this.form.controls[name].invalid;
  }

  protected async submit(): Promise<void> {
    if (this.pending()) {
      return;
    }
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.focus(this.form.controls.username.invalid ? 'username' : 'password');
      return;
    }
    await this.send();
  }

  private async send(): Promise<void> {
    const { username, password } = this.form.getRawValue();
    this.pending.set(true);
    this.revealed.set(false);
    try {
      await this.session.signIn({ username: username.trim(), password });
      await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    } catch (failure) {
      this.showFailure(failure);
    } finally {
      this.pending.set(false);
    }
  }

  private showFailure(failure: unknown): void {
    const error = toAppError(failure);
    this.error.set(loginErrorMessage(error));
    if (error.code === 'INVALID_CREDENTIALS' || error.code === 'TOO_MANY_ATTEMPTS') {
      this.form.controls.password.reset();
      this.submitted.set(false);
    }
    this.focus('password');
  }

  private focus(name: 'username' | 'password'): void {
    (name === 'username' ? this.usernameField() : this.passwordField()).nativeElement.focus();
  }
}
