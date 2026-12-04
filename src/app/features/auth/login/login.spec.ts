import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Login } from './login';
import { ToastService } from '../../../core/services/toast.service';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ToastService,
          useValue: { success() {}, error() {}, warning() {}, info() {} }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('requires phone, password and captcha before enabling submit', () => {
    expect(component.loginForm.valid).toBe(false);

    component.loginForm.patchValue({
      phone: '09120000000',
      password: 'secret123',
      captchaAnswer: '1234',
      captchaId: 'captcha-id'
    });

    expect(component.loginForm.valid).toBe(true);
  });

  it('rejects passwords shorter than eight characters', () => {
    component.loginForm.patchValue({
      phone: '09120000000',
      password: 'short',
      captchaAnswer: '1234',
      captchaId: 'captcha-id'
    });

    expect(component.loginForm.get('password')?.hasError('minlength')).toBe(true);
  });
});
