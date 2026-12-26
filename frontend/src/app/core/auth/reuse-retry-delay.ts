import { InjectionToken } from '@angular/core';

export const AFTER_RELOAD_MS = 500;
export const AFTER_OPENING_MS = 150;

/**
 * How long to wait before asking once more for a refresh that was refused. A reload may have cut off
 * the page that was refreshing, so its new cookie is still on the way; a page that was simply opened
 * should not keep somebody without a session waiting.
 */
export const REUSE_RETRY_MS = new InjectionToken<number>('REUSE_RETRY_MS', {
  providedIn: 'root',
  factory: () => {
    const [page] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return page?.type === 'navigate' ? AFTER_OPENING_MS : AFTER_RELOAD_MS;
  },
});
