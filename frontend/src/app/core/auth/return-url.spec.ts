import { returnUrlParams, safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it.each(['/', '/raporty', '/a/b?c=1#d', '/loginy'])('shouldKeep_whenInternal %s', (url) => {
    expect(safeReturnUrl(url)).toBe(url);
  });

  it.each([
    undefined,
    null,
    '',
    'raporty',
    '//example.org',
    '/\\example.org',
    '/\t/example.org',
    'https://example.org',
    'javascript:alert(1)',
    '/login',
    '/login?returnUrl=%2Fa',
    '/login/x',
  ])('shouldGoToStart_whenAddressIs %o', (url) => {
    expect(safeReturnUrl(url)).toBe('/');
  });

  it('shouldOmitParameter_whenPageIsStart', () => {
    expect(returnUrlParams('/')).toEqual({});
    expect(returnUrlParams('/raporty')).toEqual({ returnUrl: '/raporty' });
  });
});
