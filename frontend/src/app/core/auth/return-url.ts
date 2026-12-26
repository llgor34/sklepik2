// Backslashes and control characters are read by browsers as parts of another address.
const UNSAFE_CHARACTERS = /[\\\u0000-\u001f\u007f]/;
const LOGIN_PAGE = /^\/login($|[/?#;])/;

/** The page to open after login: an address inside the application, never the login page. */
export function safeReturnUrl(value: unknown): string {
  const internal =
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !UNSAFE_CHARACTERS.test(value) &&
    !LOGIN_PAGE.test(value);
  return internal ? value : '/';
}

export function returnUrlParams(page: string): { returnUrl?: string } {
  const target = safeReturnUrl(page);
  return target === '/' ? {} : { returnUrl: target };
}
