import { DestroyRef, inject, Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { AuthResponse, isAuthResponse } from './auth-models';

export const CHANNEL_NAME = 'breakpoint-auth';

export type AuthMessage =
  { readonly type: 'logout' } | { readonly type: 'session'; readonly session: AuthResponse };

/** Tells the other tabs of this browser about login, refresh and logout. */
@Injectable({ providedIn: 'root' })
export class AuthChannel {
  private readonly channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
  private readonly received = new Subject<AuthMessage>();

  readonly messages: Observable<AuthMessage> = this.received;

  constructor() {
    this.channel?.addEventListener('message', ({ data }) => {
      if (isAuthMessage(data)) {
        this.received.next(data);
      }
    });
    inject(DestroyRef).onDestroy(() => this.channel?.close());
  }

  send(message: AuthMessage): void {
    this.channel?.postMessage(message);
  }
}

function isAuthMessage(data: unknown): data is AuthMessage {
  const message = data as Partial<{ type: unknown; session: unknown }> | null;
  return (
    message?.type === 'logout' || (message?.type === 'session' && isAuthResponse(message.session))
  );
}
