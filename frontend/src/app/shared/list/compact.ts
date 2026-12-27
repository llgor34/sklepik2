import { DestroyRef, inject, Signal, signal } from '@angular/core';

/** Phones and upright tablets; the same width at which the frame moves the menu down. */
export const COMPACT_QUERY = '(max-width: 63.99rem)';

export function injectCompact(): Signal<boolean> {
  const media = window.matchMedia?.(COMPACT_QUERY);
  const compact = signal(media?.matches ?? false);
  const update = () => compact.set(media.matches);
  media?.addEventListener('change', update);
  inject(DestroyRef).onDestroy(() => media?.removeEventListener('change', update));
  return compact;
}
