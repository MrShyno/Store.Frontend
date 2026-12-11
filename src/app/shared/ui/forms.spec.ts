import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';

import { Checkbox } from './checkbox/checkbox';
import { Field } from './field/field';
import { Select } from './select/select';
import { TextField } from './text-field/text-field';
import { Textarea } from './textarea/textarea';
import { Toggle } from './toggle/toggle';

function query<T extends Element>(fixture: { nativeElement: HTMLElement }, selector: string): T {
  const element = fixture.nativeElement.querySelector(selector);

  if (!element) {
    throw new Error(`${selector} not rendered`);
  }

  return element as T;
}

describe('app-field', () => {
  it('renders a label tied to the control and a hint', () => {
    const fixture = TestBed.createComponent(Field);
    fixture.componentRef.setInput('label', 'شمارهٔ موبایل');
    fixture.componentRef.setInput('controlId', 'phone');
    fixture.componentRef.setInput('hint', 'با صفر شروع کنید.');
    fixture.detectChanges();

    const label = query<HTMLLabelElement>(fixture, 'label');

    expect(label.textContent).toContain('شمارهٔ موبایل');
    expect(label.getAttribute('for')).toBe('phone');
    expect(query<HTMLElement>(fixture, '#phone-hint').textContent).toContain(
      'با صفر شروع کنید.'
    );
  });

  it('replaces the hint with a politely announced error', () => {
    const fixture = TestBed.createComponent(Field);
    fixture.componentRef.setInput('label', 'شمارهٔ موبایل');
    fixture.componentRef.setInput('controlId', 'phone');
    fixture.componentRef.setInput('hint', 'با صفر شروع کنید.');
    fixture.componentRef.setInput('error', 'شمارهٔ موبایل معتبر نیست.');
    fixture.detectChanges();

    const region = query<HTMLElement>(fixture, '.app-field__messages');

    expect(region.getAttribute('role')).toBe('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(query<HTMLElement>(fixture, '#phone-error').textContent).toContain(
      'شمارهٔ موبایل معتبر نیست.'
    );
    expect(fixture.nativeElement.querySelector('#phone-hint')).toBeNull();
  });

  it('marks a required field and keeps the message slot reserved', () => {
    const fixture = TestBed.createComponent(Field);
    fixture.componentRef.setInput('label', 'نام');
    fixture.componentRef.setInput('controlId', 'name');
    fixture.componentRef.setInput('required', true);
    fixture.detectChanges();

    const marker = query<HTMLElement>(fixture, '.app-field__required');

    expect(marker.textContent).toContain('*');
    expect(marker.getAttribute('aria-hidden')).toBe('true');
    expect(query<HTMLElement>(fixture, '.app-field__messages')).not.toBeNull();
  });
});

describe('app-text-field', () => {
  function createTextField(
    control: FormControl<string>,
    kind: 'text' | 'tel' | 'numeric' | 'email' | 'password' = 'text'
  ) {
    const fixture = TestBed.createComponent(TextField);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('label', 'شمارهٔ موبایل');
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();

    return fixture;
  }

  it('binds the control value without formatting it', () => {
    const control = new FormControl('09120000000', { nonNullable: true });
    const fixture = createTextField(control, 'tel');
    const input = query<HTMLInputElement>(fixture, 'input');

    expect(input.value).toBe('09120000000');
    expect(input.type).toBe('tel');
    expect(input.getAttribute('inputmode')).toBe('tel');

    input.value = '۰۹۱۲';
    input.dispatchEvent(new Event('input'));

    expect(control.value).toBe('۰۹۱۲');
  });

  it('uses inputmode for numeric values instead of type=number', () => {
    const fixture = createTextField(new FormControl('', { nonNullable: true }), 'numeric');
    const input = query<HTMLInputElement>(fixture, 'input');

    expect(input.type).toBe('text');
    expect(input.getAttribute('inputmode')).toBe('numeric');
  });

  it('sets dir=ltr only for a technical value', () => {
    const fixture = createTextField(new FormControl('', { nonNullable: true }), 'email');

    expect(query<HTMLInputElement>(fixture, 'input').getAttribute('dir')).toBeNull();

    fixture.componentRef.setInput('dir', 'ltr');
    fixture.detectChanges();

    expect(query<HTMLInputElement>(fixture, 'input').getAttribute('dir')).toBe('ltr');
  });

  it('wires the error through aria-invalid and aria-describedby', () => {
    const fixture = createTextField(new FormControl('', { nonNullable: true }));
    fixture.componentRef.setInput('error', 'این فیلد الزامی است.');
    fixture.detectChanges();

    const input = query<HTMLInputElement>(fixture, 'input');
    const describedBy = input.getAttribute('aria-describedby');

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(describedBy).toBe(`${input.id}-error`);
    expect(fixture.nativeElement.querySelector(`#${describedBy}`)?.textContent).toContain(
      'این فیلد الزامی است.'
    );
  });

  it('toggles password visibility without touching the value', () => {
    const control = new FormControl('secret123', { nonNullable: true });
    const fixture = createTextField(control, 'password');
    const input = query<HTMLInputElement>(fixture, 'input');
    const reveal = query<HTMLButtonElement>(fixture, '.app-text-field__reveal');

    expect(input.type).toBe('password');
    expect(reveal.getAttribute('aria-label')).toBe('نمایش رمز عبور');
    expect(reveal.getAttribute('aria-pressed')).toBe('false');

    reveal.click();
    fixture.detectChanges();

    expect(query<HTMLInputElement>(fixture, 'input').type).toBe('text');
    expect(
      query<HTMLButtonElement>(fixture, '.app-text-field__reveal').getAttribute('aria-label')
    ).toBe('پنهان کردن رمز عبور');
    expect(
      query<HTMLButtonElement>(fixture, '.app-text-field__reveal').getAttribute('aria-pressed')
    ).toBe('true');
    expect(control.value).toBe('secret123');
  });
});

describe('app-textarea', () => {
  it('renders a labelled multi-line control', () => {
    const control = new FormControl('یادداشت', { nonNullable: true });
    const fixture = TestBed.createComponent(Textarea);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('label', 'توضیحات');
    fixture.detectChanges();

    const textarea = query<HTMLTextAreaElement>(fixture, 'textarea');

    expect(textarea.value).toBe('یادداشت');
    expect(textarea.getAttribute('rows')).toBe('3');
    expect(textarea.getAttribute('aria-describedby')).toBeNull();
    expect(query<HTMLLabelElement>(fixture, 'label').getAttribute('for')).toBe(textarea.id);
  });
});

describe('app-select', () => {
  const options = [
    { value: 'IRR', label: 'ریال' },
    { value: 'IRT', label: 'تومان' }
  ] as const;

  it('renders the given options and submits the raw value', () => {
    const control = new FormControl('IRR', { nonNullable: true });
    const fixture = TestBed.createComponent(Select);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('label', 'واحد پول');
    fixture.componentRef.setInput('options', options);
    fixture.detectChanges();

    const select = query<HTMLSelectElement>(fixture, 'select');
    const rendered = Array.from(select.options).map((option) => option.textContent?.trim());

    expect(rendered).toEqual(['ریال', 'تومان']);

    select.value = 'IRT';
    select.dispatchEvent(new Event('change'));

    expect(control.value).toBe('IRT');
  });

  it('marks an invalid select for assistive technology', () => {
    const fixture = TestBed.createComponent(Select);
    fixture.componentRef.setInput('control', new FormControl('', { nonNullable: true }));
    fixture.componentRef.setInput('label', 'واحد پول');
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('error', 'این فیلد الزامی است.');
    fixture.detectChanges();

    const select = query<HTMLSelectElement>(fixture, 'select');

    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select.getAttribute('aria-describedby')).toBe(`${select.id}-error`);
  });
});

describe('app-checkbox', () => {
  it('toggles through the native input and emits the new value', () => {
    const fixture = TestBed.createComponent(Checkbox);
    fixture.componentRef.setInput('label', 'به یاد بسپار');
    fixture.detectChanges();

    const input = query<HTMLInputElement>(fixture, 'input');

    expect(fixture.componentInstance.checked()).toBe(false);

    input.click();
    fixture.detectChanges();

    expect(input.checked).toBe(true);
    expect(fixture.componentInstance.checked()).toBe(true);
    expect(query<HTMLElement>(fixture, '.app-checkbox').className).toContain(
      'app-checkbox--checked'
    );
  });

  it('renders the indeterminate state and can be disabled', () => {
    const fixture = TestBed.createComponent(Checkbox);
    fixture.componentRef.setInput('label', 'همه');
    fixture.componentRef.setInput('indeterminate', true);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const label = query<HTMLElement>(fixture, '.app-checkbox');
    const input = query<HTMLInputElement>(fixture, 'input');

    expect(label.className).toContain('app-checkbox--indeterminate');
    expect(label.className).toContain('app-checkbox--disabled');
    expect(input.indeterminate).toBe(true);
    expect(input.disabled).toBe(true);
  });
});

describe('app-toggle', () => {
  it('exposes role=switch with aria-checked and toggles', () => {
    const fixture = TestBed.createComponent(Toggle);
    fixture.componentRef.setInput('label', 'اعلان‌ها');
    fixture.detectChanges();

    const input = query<HTMLInputElement>(fixture, 'input');

    expect(input.getAttribute('role')).toBe('switch');
    expect(input.getAttribute('aria-checked')).toBe('false');

    input.click();
    fixture.detectChanges();

    const toggled = query<HTMLInputElement>(fixture, 'input');

    expect(toggled.getAttribute('aria-checked')).toBe('true');
    expect(fixture.componentInstance.checked()).toBe(true);
    expect(query<HTMLElement>(fixture, '.app-toggle').className).toContain('app-toggle--on');
  });

  it('does not toggle while disabled', () => {
    const fixture = TestBed.createComponent(Toggle);
    fixture.componentRef.setInput('label', 'اعلان‌ها');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    query<HTMLInputElement>(fixture, 'input').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.checked()).toBe(false);
  });
});
