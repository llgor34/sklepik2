import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { settle } from '@core/auth/auth-testing';
import { FormDialog } from './form-dialog';

@Component({
  imports: [FormDialog, ReactiveFormsModule],
  template: `
    <app-form-dialog heading="Test" [form]="form">
      <input id="first" [formControl]="form.controls.first" />
      <input id="second" [formControl]="form.controls.second" />
    </app-form-dialog>
  `,
})
class Host {
  readonly form = inject(FormBuilder).group({ first: [''], second: [''] });
}

describe('the first focus of a form dialog', () => {
  let page: HTMLElement;

  beforeEach(() => {
    const fixture = TestBed.createComponent(Host);
    page = fixture.nativeElement;
    document.body.appendChild(page);
    fixture.detectChanges();
  });
  afterEach(() => page.remove());

  it('shouldBeOnTheFirstField', async () => {
    await settle(20);

    expect(document.activeElement?.id).toBe('first');
  });

  it('shouldNotBeTakenFromAFieldAlreadyChosen', async () => {
    page.querySelector<HTMLInputElement>('#second')!.focus();

    await settle(20);

    expect(document.activeElement?.id).toBe('second');
  });
});
