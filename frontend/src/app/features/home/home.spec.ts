import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppError } from '@core/errors/app-error';
import { HelloApi, HelloResponse } from '@features/home/hello-api';
import { Home } from '@features/home/home';
import { Subject } from 'rxjs';

const HELLO = { message: 'Witaj w BreakPoint', serverTime: '2026-12-23T14:05:00+01:00' };
const DOWN = new AppError('unavailable', 'Serwer jest chwilowo niedostępny.');

let requests: Subject<HelloResponse>[];
let fixture: ComponentFixture<Home>;
let page: HTMLElement;

async function render(): Promise<void> {
  requests = [];
  const getHello = () => {
    const request = new Subject<HelloResponse>();
    requests.push(request);
    return request;
  };
  TestBed.configureTestingModule({ providers: [{ provide: HelloApi, useValue: { getHello } }] });
  fixture = TestBed.createComponent(Home);
  page = fixture.nativeElement;
  document.body.appendChild(page);
  await fixture.whenStable();
}

async function succeed(): Promise<void> {
  requests.at(-1)?.next(HELLO);
  await fixture.whenStable();
}

async function fail(): Promise<void> {
  requests.at(-1)?.error(DOWN);
  await fixture.whenStable();
}

function retryButton(): HTMLButtonElement {
  const button = page.querySelector('button');
  if (!button) {
    throw new Error('no retry button');
  }
  return button;
}

async function retry(): Promise<void> {
  retryButton().focus();
  retryButton().click();
  await fixture.whenStable();
}

const text = (selector: string) => page.querySelector(selector)?.textContent ?? '';

describe('Home states', () => {
  beforeEach(render);
  afterEach(() => page.remove());

  it('shouldShowLoading_whenWaitingForServer', () => {
    expect(text('[role=status]')).toContain('Ładowanie');
    expect(page.querySelector('button')).toBeNull();
  });

  it('shouldShowServerMessageAndWarsawTime_whenRequestSucceeds', async () => {
    await succeed();

    expect(text('[role=status]')).toContain('Witaj w BreakPoint');
    expect(text('time')).toBe('23.12.2026 14:05');
    expect(text('[role=status]')).not.toContain('Ładowanie');
  });

  it('shouldShowErrorWithRetry_whenRequestFails', async () => {
    await fail();

    expect(text('[role=alert]')).toContain('Nie udało się pobrać danych');
    expect(text('[role=alert]')).toContain('Serwer jest chwilowo niedostępny.');
    expect(retryButton().textContent).toContain('Spróbuj ponownie');
    expect(text('[role=status]')).not.toContain('Ładowanie');
  });
});

describe('Home retry', () => {
  beforeEach(async () => {
    await render();
    await fail();
  });
  afterEach(() => page.remove());

  it('shouldGoBackToLoading_whenRetried', async () => {
    await retry();

    expect(requests).toHaveLength(2);
    expect(text('[role=status]')).toContain('Ładowanie');
    expect(text('[role=alert]').trim()).toBe('');
  });

  it('shouldShowSuccess_whenRetrySucceeds', async () => {
    await retry();
    await succeed();

    expect(text('[role=status]')).toContain('Witaj w BreakPoint');
    expect(page.querySelector('button')).toBeNull();
  });

  it('shouldKeepFocusInTheView_whenRetried', async () => {
    await retry();

    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.contains(page.querySelector('[role=status]'))).toBe(true);
  });

  it('shouldKeepFocusBeforeTheButton_whenRetryFailsAgain', async () => {
    await retry();
    await fail();

    expect(document.activeElement?.contains(retryButton())).toBe(true);
  });
});

describe('Home typography (REV-009)', () => {
  beforeEach(render);
  afterEach(() => page.remove());

  it('shouldUseLineHeightOfTheScale_forTheServerMessage', async () => {
    await succeed();

    const message = page.querySelector('.message') as HTMLElement;
    expect(getComputedStyle(message).lineHeight).toBe('32px');
  });
});
