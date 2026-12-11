import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { AuthLayout } from './auth-layout';

describe('AuthLayout', () => {
  let fixture: ComponentFixture<AuthLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthLayout],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthLayout);
    fixture.detectChanges();
  });

  it('renders the routed outlet', () => {
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
  });

  it('renders the product wordmark from the identity constant', () => {
    const wordmark = fixture.nativeElement.querySelector('.auth-layout__wordmark');

    expect((wordmark.textContent as string).trim()).toBe(APP_IDENTITY.displayName);
  });

  it('scopes the modern design system instead of the legacy template', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.classList.contains('app-modern-root')).toBe(true);
    expect(host.querySelector('.login-container, .form-check, .col-lg-6')).toBeNull();
  });
});
