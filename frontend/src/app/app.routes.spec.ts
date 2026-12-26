import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Home } from '@features/home/home';
import { NotFound } from '@features/not-found/not-found';
import { App } from './app';
import { routes } from './app.routes';

async function open(url: string) {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
  });
  const harness = await RouterTestingHarness.create(url);
  return {
    component: harness.routeDebugElement?.componentInstance,
    page: harness.routeNativeElement as HTMLElement,
    title: TestBed.inject(Title).getTitle(),
  };
}

describe('routes', () => {
  it('shouldShowStartPage_whenRootAddress', async () => {
    const { component, title } = await open('/');

    expect(component).toBeInstanceOf(Home);
    expect(title).toBe('BreakPoint – Start');
  });

  it.each(['/nie-ma', '/a/b/c'])('shouldShowNotFound_whenAddressIs %s', async (url) => {
    const { component, page, title } = await open(url);

    expect(component).toBeInstanceOf(NotFound);
    expect(page.querySelector('h1')?.textContent).toBe('Nie znaleziono strony');
    expect(title).toBe('BreakPoint – Nie znaleziono strony');
  });

  it('shouldLinkHome_whenNotFound', async () => {
    const { page } = await open('/nie-ma');

    expect(page.querySelector('a')?.getAttribute('href')).toBe('/');
  });
});

describe('App header', () => {
  it('shouldLinkHome_whenBrandShown', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector('header a');
    expect(link.getAttribute('href')).toBe('/');
    expect(link.textContent.trim()).toBe('BreakPoint');
  });
});
