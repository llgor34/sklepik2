import { inject, Injectable } from '@angular/core';
import { CanDeactivateFn, Router } from '@angular/router';
import { Session } from '@core/auth/session';

export interface OpenForm {
  /** Asks before something is lost; resolves to `true` when it may be. */
  mayClose(): Promise<boolean>;
  close(): void;
}

/** The open form dialogs, so that the browser's back button asks too. */
@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly forms: OpenForm[] = [];

  register(form: OpenForm): () => void {
    this.forms.push(form);
    return () => void this.forms.splice(this.forms.indexOf(form), 1);
  }

  anyOpen(): boolean {
    return this.forms.length > 0;
  }

  /** Asks the dialog on top, then the ones under it. */
  async mayLeave(): Promise<boolean> {
    for (const form of [...this.forms].reverse()) {
      if (!(await form.mayClose())) {
        return false;
      }
    }
    return true;
  }

  /** Closes the dialog on top, if nothing is lost that somebody wants to keep. */
  async closeTop(): Promise<void> {
    const top = this.forms.at(-1);
    if (top && (await top.mayClose())) {
      top.close();
    }
  }
}

const path = (url: string) => url.split('?')[0];

/**
 * A login that is over is never held back. "Back" within one page, where only the query parameters
 * change, closes the form and leaves the page as it was.
 */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = (_page, _route, current, next) => {
  const forms = inject(UnsavedChanges);
  const router = inject(Router);
  if (!inject(Session).user()) {
    return true;
  }
  if (path(current.url) !== path(next.url)) {
    return forms.mayLeave();
  }
  if (router.currentNavigation()?.trigger !== 'popstate' || !forms.anyOpen()) {
    return true;
  }
  void forms.closeTop();
  return false;
};

/** Spread into every route with a form dialog. */
export const FORM_PAGE = {
  canDeactivate: [unsavedChangesGuard],
  // Without it the guard would not run when only the query parameters change.
  runGuardsAndResolvers: 'paramsOrQueryParamsChange' as const,
};
