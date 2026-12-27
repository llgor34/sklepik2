import { TestBed } from '@angular/core/testing';
import { settle } from '@core/auth/auth-testing';
import { MessageHost } from './message-host';
import { Messages } from './messages';

async function render() {
  const fixture = TestBed.createComponent(MessageHost);
  const page = fixture.nativeElement as HTMLElement;
  await fixture.whenStable();
  const settled = async () => {
    await settle();
    await fixture.whenStable();
  };
  return { page, settled, messages: TestBed.inject(Messages) };
}

describe('messages', () => {
  it('shouldOfferCofnijAndRunItOnce_whenTheActionCanBeUndone', async () => {
    const { page, settled, messages } = await render();
    const undo = vi.fn();

    messages.success('Dezaktywowano „Ser”.', undo);
    await settled();

    expect(page.querySelector('[role=alert]')?.textContent).toContain('Dezaktywowano „Ser”.');
    page.querySelector<HTMLButtonElement>('.undo')?.click();
    expect(undo).toHaveBeenCalledOnce();
  });

  it('shouldHaveNoCofnij_whenThereIsNothingToUndo', async () => {
    const { page, settled, messages } = await render();

    messages.success('Zapisano.');
    messages.error('Brak połączenia z serwerem.');
    await settled();

    expect(page.textContent).toContain('Zapisano.');
    expect(page.textContent).toContain('Brak połączenia z serwerem.');
    expect(page.querySelector('.undo')).toBeNull();
    expect(page.querySelector('.failed .pi-times-circle')).not.toBeNull();
    expect(page.querySelector('.close')?.getAttribute('aria-label')).toBe('Zamknij');
  });
});

describe('the focus after a message', () => {
  it.each(['.undo', '.close'])('shouldGoBackToWhereItWas_after %s', async (selector) => {
    const { page, settled, messages } = await render();
    const opener = document.body.appendChild(document.createElement('button'));
    document.body.appendChild(page);
    opener.focus();

    messages.success('Dezaktywowano „Ser”.', () => undefined);
    await settled();
    const pressed = page.querySelector<HTMLButtonElement>(selector)!;
    pressed.focus();
    pressed.click();
    await settled();

    expect(document.activeElement).toBe(opener);
    opener.remove();
    page.remove();
  });
});
