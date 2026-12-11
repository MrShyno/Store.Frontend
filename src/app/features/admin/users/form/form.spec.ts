import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { UserForm } from './form';
import { UserService } from '../user.service';
import { AdminPageChrome } from '../../../../layouts/admin-layout/admin-page-chrome';

@Component({ selector: 'app-form-stub', standalone: true, template: '' })
class StubPage {}

const serverUser = {
  id: 4,
  firstName: 'سارا',
  lastName: 'کاظمی',
  phone: '09121234567',
  email: 'sara@example.org',
  disabled: false,
  nationalCode: '0012345678',
  createdAt: '2025-01-05T10:00:00Z'
};

describe('UserForm (mobile)', () => {
  let fixture: ComponentFixture<UserForm>;
  let component: UserForm;
  let service: {
    getUserById: ReturnType<typeof vi.fn>;
    createUser: ReturnType<typeof vi.fn>;
    updateUser: ReturnType<typeof vi.fn>;
  };

  async function setup(
    segment: 'create' | 'edit' | 'view',
    params: Record<string, string> = {}
  ): Promise<void> {
    service = {
      getUserById: vi.fn(() => of({ isSuccess: true, data: serverUser })),
      createUser: vi.fn(() => of({ isSuccess: true })),
      updateUser: vi.fn(() => of({ isSuccess: true }))
    };

    const paramMap: ParamMap = convertToParamMap(params);

    await TestBed.configureTestingModule({
      imports: [UserForm],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'dashboard/users/list', component: StubPage }]),
        { provide: UserService, useValue: service },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { url: [{ path: segment }], paramMap } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const form = () => component['form'];

  function submit(): void {
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  it('claims the app bar back link and never the drawer trigger', async () => {
    await setup('create');

    expect(TestBed.inject(AdminPageChrome).backLink()).toBe('/dashboard/users/list');
  });

  it('creates a user with the unchanged payload and Latin digits', async () => {
    await setup('create');

    form().controls.firstName.setValue('سارا');
    form().controls.lastName.setValue('کاظمی');
    form().controls.phone.setValue('۰۹۱۲۱۲۳۴۵۶۷');
    form().controls.nationalCode.setValue('۰۰۱۲۳۴۵۶۷۸');
    form().controls.email.setValue('sara@example.org');
    form().controls.password.setValue('12345678');

    submit();

    expect(service.createUser).toHaveBeenCalledWith({
      firstName: 'سارا',
      lastName: 'کاظمی',
      phone: '09121234567',
      email: 'sara@example.org',
      meliCode: '0012345678',
      password: '12345678'
    });
  });

  it('keeps the password rule: minLength 8 in create mode', async () => {
    await setup('create');

    form().controls.firstName.setValue('سارا');
    form().controls.lastName.setValue('کاظمی');
    form().controls.phone.setValue('09121234567');
    form().controls.password.setValue('1234567');

    submit();

    expect(service.createUser).not.toHaveBeenCalled();
    expect(text()).toContain('رمز عبور باید حداقل ۸ نویسه باشد.');
  });

  it('loads the user and updates with the id on edit', async () => {
    await setup('edit', { id: '4' });

    expect(service.getUserById).toHaveBeenCalledWith(4);
    expect(form().controls.nationalCode.value).toBe('0012345678');

    form().controls.firstName.setValue('سارا');
    form().controls.lastName.setValue('کاظمی');
    form().controls.phone.setValue('۰۹۱۲۰۰۰۰۰۰۰');

    submit();

    expect(service.updateUser).toHaveBeenCalledWith({
      id: 4,
      firstName: 'سارا',
      lastName: 'کاظمی',
      phone: '09120000000',
      email: 'sara@example.org',
      meliCode: '0012345678'
    });
  });

  it('normalizes Persian digits when a technical field loses focus', async () => {
    await setup('create');

    form().controls.phone.setValue('۰۹۱۲۱۲۳۴۵۶۷');
    component['onTechnicalBlur']('phone');

    expect(form().controls.phone.value).toBe('09121234567');
  });

  it('renders view mode read-only with Persian digits and no submit', async () => {
    await setup('view', { id: '4' });

    expect(form().disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(text()).toContain('۰۹۱۲۱۲۳۴۵۶۷');
    expect(text()).toContain('۰۰۱۲۳۴۵۶۷۸');
    expect(text()).toContain('فعال');
    expect(text()).not.toContain('ذخیرهٔ تغییرات');
  });

  it('maps a 400 from the server to Persian inline copy', async () => {
    await setup('create');
    service.createUser.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));

    form().controls.firstName.setValue('سارا');
    form().controls.lastName.setValue('کاظمی');
    form().controls.phone.setValue('09121234567');
    form().controls.password.setValue('12345678');

    submit();

    expect(text()).toContain('اطلاعات ارسال‌شده معتبر نیست.');
    expect(text()).not.toContain('Bad Request');
  });

  it('maps a 409 to a refresh hint instead of the English message', async () => {
    await setup('edit', { id: '4' });
    service.updateUser.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));

    form().controls.firstName.setValue('سارا');
    form().controls.lastName.setValue('کاظمی');
    form().controls.phone.setValue('09121234567');

    submit();

    expect(text()).toContain('این کاربر هم‌زمان تغییر کرده است.');
  });

  it('uses Persian validation copy and Persian-only placeholders', async () => {
    await setup('create');

    submit();

    expect(text()).toContain('نام را وارد کنید.');
    expect(text()).not.toContain('example@example.com');
  });

  it('navigates back to the list from view mode', async () => {
    await setup('view', { id: '4' });

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const back = Array.from(fixture.nativeElement.querySelectorAll('app-button button')).find(
      (button) => (button as HTMLElement).textContent?.includes('بازگشت به فهرست')
    ) as HTMLElement;

    back.click();

    expect(navigate).toHaveBeenCalledWith(['/dashboard/users/list']);
  });
});
