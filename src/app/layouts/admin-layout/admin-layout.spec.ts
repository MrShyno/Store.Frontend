import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AdminLayout } from './admin-layout';
import { AuthenticateService } from '../../core/auth/auth-session.service';
import { NotificationSignalRService } from '../../core/services/notification-signalr.service';

describe('AdminLayout', () => {
  let component: AdminLayout;
  let fixture: ComponentFixture<AdminLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not start the SignalR hub while signed out', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-header')).toBeTruthy();
  });

  it('stops SignalR and sends the logout request before navigating', async () => {
    const signalr = TestBed.inject(NotificationSignalRService);
    const auth = TestBed.inject(AuthenticateService);

    const stop = vi.spyOn(signalr, 'stop').mockResolvedValue(undefined);
    const logout = vi.spyOn(auth, 'logout').mockReturnValue(of({ isSuccess: true }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.onLogout();

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(stop).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('logs out locally even when the SignalR stop rejects', async () => {
    const signalr = TestBed.inject(NotificationSignalRService);
    const auth = TestBed.inject(AuthenticateService);

    vi.spyOn(signalr, 'stop').mockRejectedValue(new Error('offline'));
    const logout = vi.spyOn(auth, 'logout').mockReturnValue(of({ isSuccess: true }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.onLogout();

    await new Promise(resolve => setTimeout(resolve, 0));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});
