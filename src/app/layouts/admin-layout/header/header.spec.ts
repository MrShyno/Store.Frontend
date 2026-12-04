import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Header } from './header';
import { AuthenticateService } from '../../../core/auth/auth-session.service';

describe('Header permission gate', () => {
  let fixture: ComponentFixture<Header>;
  let hasPermission: ReturnType<typeof vi.fn>;

  const build = async (granted: boolean) => {
    hasPermission = vi.fn(() => granted);

    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([]),
        {
          provide: AuthenticateService,
          useValue: {
            hasPermission,
            getCurrentUser: () => null,
            isLoggedIn: () => true
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
  };

  it('shows the sessions entry when the permission is granted', async () => {
    await build(true);

    expect(fixture.nativeElement.textContent).toContain('نشست ها');
    expect(hasPermission).toHaveBeenCalledWith('userSessionGetUserSessionsByUserId');
  });

  it('hides the sessions entry when the permission is missing', async () => {
    await build(false);

    expect(fixture.nativeElement.textContent).not.toContain('نشست ها');
  });

  it('never links to the unsupported /profile route', async () => {
    await build(true);

    expect(fixture.nativeElement.innerHTML).not.toContain('/profile');
  });
});
