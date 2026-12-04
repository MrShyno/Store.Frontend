import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, RouterOutlet } from '@angular/router';

import { AuthenticateService } from '../../core/auth/auth-session.service';
import { NotificationSignalRService } from '../../core/services/notification-signalr.service';
import { Header } from './header/header';
import { Sidebar } from './sidebar/sidebar';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, Header, Sidebar, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrls: ['./admin-layout.css']
})
export class AdminLayout {
  private readonly notificationSignalRService = inject(NotificationSignalRService);
  private readonly authenticateService = inject(AuthenticateService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    if (this.authenticateService.isLoggedIn()) {
      await this.notificationSignalRService.start();
    }
  }

  onLogout(): void {
    // A failed hub stop must not block the logout; either way, local state and
    // the server session are ended and the user returns to the login screen.
    void this.notificationSignalRService
      .stop()
      .catch(() => undefined)
      .then(() => this.finishLogout());
  }

  private finishLogout(): void {
    // Subscribing is what actually sends the request.
    this.authenticateService.logout().subscribe({
      next: () => void this.router.navigate(['/auth/login']),
      error: () => void this.router.navigate(['/auth/login'])
    });
  }
}
