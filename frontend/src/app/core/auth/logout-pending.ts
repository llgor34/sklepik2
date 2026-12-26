// Says only that a logout is unfinished: no token and no name. All tabs see the same mark.
export const LOGOUT_PENDING_KEY = 'breakpoint.logoutPending';

export function isLogoutPending(): boolean {
  try {
    return localStorage.getItem(LOGOUT_PENDING_KEY) !== null;
  } catch {
    return false;
  }
}

export function markLogoutPending(): void {
  try {
    localStorage.setItem(LOGOUT_PENDING_KEY, 'true');
  } catch {
    // Storage can be blocked by the browser; logout itself must still work.
  }
}

export function clearLogoutPending(): void {
  try {
    localStorage.removeItem(LOGOUT_PENDING_KEY);
  } catch {
    // Nothing could have been stored either.
  }
}
