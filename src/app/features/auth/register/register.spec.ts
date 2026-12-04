import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { Register } from './register';
import { ToastService } from '../../../core/services/toast.service';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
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

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('flags a password confirmation mismatch', () => {
    component.registerForm.patchValue({
      firstName: 'علی',
      lastName: 'رضایی',
      phone: '09120000000',
      password: 'secret123',
      confirmPassword: 'different123',
      captchaAnswer: '1234',
      captchaId: 'captcha-id'
    });

    expect(component.registerForm.hasError('passwordMismatch')).toBe(true);
  });
});
