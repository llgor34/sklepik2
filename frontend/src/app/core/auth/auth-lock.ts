import { Injectable } from '@angular/core';

const LOCK_NAME = 'breakpoint-auth';

/**
 * Runs the requests that change the refresh cookie one at a time: across all tabs with the Web Locks
 * API, otherwise (old browser, plain HTTP) only within this tab.
 */
@Injectable({ providedIn: 'root' })
export class AuthLock {
  private readonly locks: LockManager | undefined = globalThis.navigator?.locks;
  private tail: Promise<unknown> = Promise.resolve();

  readonly sharedByTabs = this.locks !== undefined;

  run<T>(task: () => Promise<T>): Promise<T> {
    if (this.locks) {
      return this.locks.request(LOCK_NAME, task) as Promise<T>;
    }
    const result = this.tail.then(task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
