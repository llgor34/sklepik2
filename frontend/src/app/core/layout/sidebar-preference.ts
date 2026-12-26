export const SIDEBAR_KEY = 'breakpoint.sidebarCollapsed';

/** The only thing this application keeps in the browser's storage. */
export function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

export function storeCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, String(collapsed));
  } catch {
    // Storage can be blocked by the browser; the sidebar then forgets its state.
  }
}
