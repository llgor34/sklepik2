import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { answer, fail, nextRequest, problem, settle, typedPassword } from '@core/auth/auth-testing';
import { Session } from '@core/auth/session';
import {
  fakeRouter,
  httpProviders,
  installWebLocks,
  LOGIN,
  LOGOUT,
  refuseAgain,
  REFRESH,
  removeWebLocks,
} from '@core/auth/session-testing';
import { ERROR_MESSAGES } from '@core/errors/app-error';
import { Login } from './login';

let fixture: ComponentFixture<Login>;
let page: HTMLElement;
let router: ReturnType<typeof fakeRouter>;

const input = (id: string) => page.querySelector(`#${id}`) as HTMLInputElement;
const submitButton = () => page.querySelector('[type=submit]') as HTMLButtonElement;
const shown = () => page.textContent?.replace(/\s+/g, ' ') ?? '';

async function settled(): Promise<void> {
  await settle();
  await fixture.whenStable();
}

async function submit(username = ' anna.nowak ', password = typedPassword): Promise<void> {
  for (const [id, value] of Object.entries({ username, password })) {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
  }
  submitButton().click();
  await settled();
}

beforeEach(async () => {
  router = fakeRouter('/login');
  TestBed.configureTestingModule({
    providers: [...httpProviders, { provide: Router, useValue: router }],
  });
  fixture = TestBed.createComponent(Login);
  page = fixture.nativeElement;
  document.body.appendChild(page);
  await settled();
});
afterEach(() => page.remove());

beforeEach(() => installWebLocks());
afterEach(() => removeWebLocks());

describe('Login form', () => {
  it('shouldFocusUsername_whenOpened', () => {
    expect(document.activeElement).toBe(input('username'));
  });

  it('shouldLabelFieldsAndLetBrowserFillThem', () => {
    expect(input('username').labels?.[0].textContent).toContain('Nazwa użytkownika');
    expect(input('password').labels?.[0].textContent).toContain('Hasło');
    expect(input('username').autocomplete).toBe('username');
    expect(input('password').autocomplete).toBe('current-password');
  });

  it('shouldExplainAndNotSend_whenFieldsAreEmpty', async () => {
    await submit('  ', '');

    expect(shown()).toContain('Wpisz nazwę użytkownika.');
    expect(shown()).toContain('Wpisz hasło.');
    expect(input('username').getAttribute('aria-describedby')).toBe('username-error');
    TestBed.inject(HttpTestingController).expectNone(LOGIN);
  });
});

describe('Login form in use', () => {
  it('shouldShowAndHidePassword_whenButtonPressed', async () => {
    const reveal = page.querySelector('.reveal') as HTMLButtonElement;
    const icon = () => reveal.querySelector('[aria-hidden=true]')?.classList;
    expect(input('password').type).toBe('password');
    expect(reveal.getAttribute('aria-label')).toBe('Pokaż hasło');
    expect(icon()).toContain('pi-eye');

    reveal.click();
    await settled();

    expect(input('password').type).toBe('text');
    expect(reveal.getAttribute('aria-label')).toBe('Ukryj hasło');
    expect(icon()).toContain('pi-eye-slash');

    reveal.click();
    await settled();

    expect(input('password').type).toBe('password');
    expect(reveal.getAttribute('aria-label')).toBe('Pokaż hasło');
  });

  it('shouldSendOnceAndBlockButton_whileWaiting', async () => {
    await submit();
    expect(submitButton().disabled).toBe(true);
    page.querySelector('form')?.dispatchEvent(new Event('submit'));
    await settled();

    const request = await nextRequest(LOGIN);
    expect(request.request.body).toEqual({ username: 'anna.nowak', password: typedPassword });
  });
});

describe('Login result', () => {
  it.each([
    [undefined, '/'],
    ['/raporty', '/raporty'],
    ['//example.org', '/'],
    ['/login', '/'],
  ])('shouldGoToTheWantedPage_whenReturnUrlIs %s', async (returnUrl, target) => {
    fixture.componentRef.setInput('returnUrl', returnUrl);
    await submit();
    (await nextRequest(LOGIN)).flush(answer('jwt-one'));
    await settled();

    expect(router.navigateByUrl).toHaveBeenCalledWith(target);
  });

  it.each([
    [401, 'INVALID_CREDENTIALS', {}, 'Nieprawidłowa nazwa użytkownika lub hasło.'],
    [429, 'TOO_MANY_ATTEMPTS', { 'Retry-After': '300' }, 'Spróbuj ponownie za 5 minut.'],
  ])('shouldExplainAndClearPassword_when %i %s', async (status, code, headers, message) => {
    await submit();
    fail(await nextRequest(LOGIN), status, code, headers);
    await settled();

    expect(page.querySelector('[role=alert]')?.textContent).toContain(message);
    expect(input('password').value).toBe('');
    expect(document.activeElement).toBe(input('password'));
    expect(submitButton().disabled).toBe(false);
    expect(shown()).not.toContain('Wpisz hasło.');
  });

  it('shouldKeepPasswordAndExplain_whenServerCannotBeReached', async () => {
    await submit();
    (await nextRequest(LOGIN)).error(new ProgressEvent('error'));
    await settled();

    expect(shown()).toContain(ERROR_MESSAGES.network);
    expect(input('password').value).toBe(typedPassword);
  });
});

describe('Login result shown again', () => {
  it('shouldDropTheOldServerError_whenSubmittedWithAnEmptyField', async () => {
    await submit();
    fail(await nextRequest(LOGIN), 401, 'INVALID_CREDENTIALS');
    await settled();

    await submit('anna.nowak', '');

    expect(shown()).toContain('Wpisz hasło.');
    expect(shown()).not.toContain('Nieprawidłowa');
  });
});

describe('Login notices (REV-006)', () => {
  async function showNotice(session: Session, logout: 'fails' | 'expires'): Promise<void> {
    const done = session.signIn({ username: 'anna.nowak', password: typedPassword });
    (await nextRequest(LOGIN)).flush(answer('jwt-one'));
    await done;
    if (logout === 'fails') {
      session.signOut();
      (await nextRequest(LOGOUT)).error(new ProgressEvent('error'));
    } else {
      const renewed = session.renew(session.credentials());
      fail(await nextRequest(REFRESH), 401, 'SESSION_EXPIRED');
      await refuseAgain();
      await renewed;
    }
    await settled();
  }

  it('shouldSayThatTheSessionExpired', async () => {
    await showNotice(TestBed.inject(Session), 'expires');

    expect(shown()).toContain('Sesja wygasła. Zaloguj się ponownie.');
  });

  it('shouldSayThatTheServerDidNotConfirmTheLogout', async () => {
    await showNotice(TestBed.inject(Session), 'fails');

    expect(shown()).toContain('Wylogowano na tym urządzeniu, ale serwer tego nie potwierdził.');
    expect(shown()).toContain('odśwież stronę, aby dokończyć wylogowanie');
  });
});

describe('Login with invalid fields (REV-008)', () => {
  it.each([
    [[{ field: 'password', message: 'Hasło jest za długie.' }], 'Hasło jest za długie.'],
    [undefined, 'BAD_REQUEST.'],
  ])('shouldShowTheServerMessage_whenErrorsAre %o', async (errors, message) => {
    await submit();
    (await nextRequest(LOGIN)).flush(
      { ...problem(400, 'BAD_REQUEST'), errors },
      { status: 400, statusText: 'x' },
    );
    await settled();

    expect(page.querySelector('[role=alert]')?.textContent?.trim()).toBe(message);
  });
});
