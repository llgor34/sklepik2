import { inject, Injectable } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { Session } from '@core/auth/session';

/** Asks before something is lost; resolves to `true` when it may be. */
export type LeaveCheck = () => Promise<boolean>;

/** The open form dialogs, so that the browser's back button asks too. */
@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly checks: LeaveCheck[] = [];

  register(check: LeaveCheck): () => void {
    this.checks.push(check);
    return () => void this.checks.splice(this.checks.indexOf(check), 1);
  }

  /** Asks the dialog on top, then the ones under it. */
  async mayLeave(): Promise<boolean> {
    for (const check of [...this.checks].reverse()) {
      if (!(await check())) {
        return false;
      }
    }
    return true;
  }
}

/** For every route with a form dialog. A login that is over is never held back. */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = () =>
  !inject(Session).user() || inject(UnsavedChanges).mayLeave();
