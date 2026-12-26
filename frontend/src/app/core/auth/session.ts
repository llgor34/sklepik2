import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { toAppError } from '@core/errors/to-app-error';
import { filter, firstValueFrom } from 'rxjs';
import { AuthApi } from './auth-api';
import { AuthChannel, AuthMessage } from './auth-channel';
import { AuthLock } from './auth-lock';
import { AuthResponse, Credentials, Permission, User } from './auth-models';
import { clearLogoutPending, isLogoutPending, markLogoutPending } from './logout-pending';
import { REUSE_RETRY_MS } from './reuse-retry-delay';
import { returnUrlParams } from './return-url';

/** `unknown`: the session is being restored; `unavailable`: the server could not be asked. */
export type SessionStatus = 'unknown' | 'unavailable' | 'anonymous' | 'authenticated';
export type SessionNotice = 'expired' | 'logout-unconfirmed';

/** What a request was sent with; `login` changes on every login and logout. */
export interface SentCredentials {
  readonly accessToken: string | null;
  readonly login: number;
}

// The cookie may have been used a moment ago, by another tab or by this one just before a reload.
const REFRESH_ATTEMPTS = 2;

/** The login of this tab. The access token lives only here, in memory. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(AuthApi);
  private readonly lock = inject(AuthLock);
  private readonly channel = inject(AuthChannel);
  private readonly router = inject(Router);
  private readonly retryDelay = inject(REUSE_RETRY_MS);

  private accessToken: string | null = null;
  private login = 0;
  private refreshing: { login: number; done: Promise<void> } | null = null;

  private readonly currentStatus = signal<SessionStatus>('unknown');
  private readonly currentUser = signal<User | null>(null);
  private readonly currentNotice = signal<SessionNotice | null>(null);
  private readonly currentProblem = signal('');
  private readonly status$ = toObservable(this.currentStatus);

  readonly status = this.currentStatus.asReadonly();
  readonly user = this.currentUser.asReadonly();
  readonly notice = this.currentNotice.asReadonly();
  /** Why the server could not be asked; Polish, set while `unavailable`. */
  readonly problem = this.currentProblem.asReadonly();
  readonly known = computed(() => ['anonymous', 'authenticated'].includes(this.status()));

  private started = false;

  constructor() {
    this.channel.messages
      .pipe(takeUntilDestroyed())
      .subscribe((message) => this.onOtherTab(message));
  }

  hasPermission(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  /** Starts restoring the session from the refresh cookie, once. */
  restore(): void {
    if (!this.started) {
      this.started = true;
      this.askServer();
    }
  }

  retryRestore(): void {
    if (this.status() === 'unavailable') {
      this.askServer();
    }
  }

  async whenKnown(): Promise<void> {
    this.restore();
    if (!this.known()) {
      await firstValueFrom(this.status$.pipe(filter(() => this.known())));
    }
  }

  signIn(credentials: Credentials): Promise<void> {
    this.currentNotice.set(null);
    return this.lock.run(async () => {
      const response = await firstValueFrom(this.api.login(credentials));
      clearLogoutPending();
      this.login++;
      this.apply(response);
      this.channel.send({ type: 'session', session: response });
    });
  }

  signOut(): void {
    this.end();
    const login = this.login;
    // Stored before asking, so that a reload cannot restore a session the server has not ended.
    markLogoutPending();
    this.channel.send({ type: 'logout' });
    void this.router.navigateByUrl('/login');
    // Queued after a running refresh, so that the newest cookie is the one that gets ended.
    void this.lock
      .run(() => this.sendLogout())
      .then((confirmed) => {
        if (!confirmed && login === this.login) {
          this.currentNotice.set('logout-unconfirmed');
        }
      });
  }

  credentials(): SentCredentials {
    return { accessToken: this.accessToken, login: this.login };
  }

  /**
   * Gives the access token for repeating a rejected request, or `null` if it must not be repeated
   * because that login is over. Fails when the server could not be asked.
   */
  async renew(sent: SentCredentials): Promise<string | null> {
    if (sent.login === this.login && sent.accessToken === this.accessToken) {
      await this.sharedRefresh();
    }
    return sent.login === this.login ? this.accessToken : null;
  }

  private askServer(): void {
    this.currentStatus.set('unknown');
    this.sharedRefresh().catch((error: unknown) => {
      if (!this.known()) {
        this.currentProblem.set(toAppError(error).message);
        this.currentStatus.set('unavailable');
      }
    });
  }

  private sharedRefresh(): Promise<void> {
    if (this.refreshing?.login === this.login) {
      return this.refreshing.done;
    }
    const current = { login: this.login, done: Promise.resolve() };
    current.done = this.refresh().finally(() => {
      if (this.refreshing === current) {
        this.refreshing = null;
      }
    });
    this.refreshing = current;
    return current.done;
  }

  private refresh(): Promise<void> {
    const login = this.login;
    const before = this.accessToken;
    // True after a logout, or when another tab has brought a new token in the meantime.
    const outdated = () => login !== this.login || before !== this.accessToken;
    return this.lock.run(async () => {
      if (outdated()) {
        return;
      }
      const response = isLogoutPending() ? null : await this.requestRefresh(outdated);
      if (outdated()) {
        return;
      }
      // Checked again, as another tab may have logged out while the server was answering.
      if (isLogoutPending()) {
        await this.finishLogout();
      } else if (response) {
        this.apply(response);
        this.channel.send({ type: 'session', session: response });
      } else {
        this.expire();
      }
    });
  }

  private async sendLogout(): Promise<boolean> {
    try {
      await firstValueFrom(this.api.logout());
    } catch {
      return false;
    }
    clearLogoutPending();
    return true;
  }

  /** Completes a logout that the server has not confirmed; never refreshes. */
  private async finishLogout(): Promise<void> {
    if (this.status() === 'authenticated') {
      this.end();
      void this.router.navigateByUrl('/login');
    }
    const confirmed = await this.sendLogout();
    // At start-up the session stays unknown until here, so the login page opens with the notice.
    this.end();
    if (!confirmed) {
      this.currentNotice.set('logout-unconfirmed');
    }
  }

  /** `null` means that the server ended the session; other failures are thrown. */
  private async requestRefresh(outdated: () => boolean): Promise<AuthResponse | null> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await firstValueFrom(this.api.refresh());
      } catch (error) {
        if (toAppError(error).status !== 401) {
          throw error;
        }
        if (attempt === REFRESH_ATTEMPTS) {
          return null;
        }
        await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
        if (outdated()) {
          return null;
        }
      }
    }
  }

  private apply(response: AuthResponse): void {
    const previous = this.user()?.username;
    const otherAccount = previous !== undefined && previous !== response.user.username;
    if (otherAccount) {
      this.login++;
    }
    this.accessToken = response.accessToken;
    this.currentUser.set(response.user);
    this.currentNotice.set(null);
    this.currentStatus.set('authenticated');
    if (otherAccount) {
      void this.router.navigateByUrl('/');
    }
  }

  private end(): void {
    this.login++;
    this.accessToken = null;
    this.currentUser.set(null);
    this.currentNotice.set(null);
    this.currentStatus.set('anonymous');
  }

  private expire(): void {
    const wasLoggedIn = this.status() === 'authenticated';
    this.end();
    if (wasLoggedIn) {
      this.currentNotice.set('expired');
      const page = this.router.getCurrentNavigation()?.extractedUrl.toString() ?? this.router.url;
      void this.router.navigate(['/login'], { queryParams: returnUrlParams(page) });
    }
  }

  private onOtherTab(message: AuthMessage): void {
    const loggedIn = this.status() === 'authenticated';
    if (message.type === 'logout') {
      this.end();
      if (loggedIn) {
        void this.router.navigateByUrl('/login');
      }
    } else if (loggedIn && !isLogoutPending()) {
      // The cookie is shared, so this tab now works for whoever the other tab works for.
      this.apply(message.session);
    }
  }
}
