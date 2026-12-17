import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { asUtcInstant } from '../../../shared/utils/datetime';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { Segmented, SegmentedOption } from '../../../shared/ui/segmented/segmented';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { NotificationsApi } from './notifications.api';
import { NotificationsUnreadService } from './notifications-unread.service';
import {
  notificationDeepLink,
  notificationPresentation
} from './notifications.labels';
import { AppNotification } from './notifications.models';

type Segment = 'all' | 'unread' | 'read';
type ListState = 'loading' | 'ready' | 'empty' | 'no-results' | 'error' | 'forbidden';

const PAGE_SIZE = 20;

const SEGMENTS: readonly SegmentedOption[] = [
  { value: 'all', label: 'همه' },
  { value: 'unread', label: 'خوانده‌نشده' },
  { value: 'read', label: 'خوانده‌شده' }
];

/**
 * In-app notifications `/customer/notifications` — Slice 7.6, plan §28.1.
 *
 * The list is the backend's own page (`isRead`, `page`, `pageSize`). A row is
 * marked read before it deep-links, and every read action refreshes the shared
 * unread counter. The backend's English `title`/`message` are never rendered;
 * each known `NotificationType` has its own Persian copy (`notifications.labels`).
 *
 * Conversation references deliberately do not link yet — that route belongs to
 * Slice 7.7, so returning `null` avoids a dead link.
 */
@Component({
  selector: 'app-notifications-page',
  standalone: true,
  imports: [
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Icon,
    IconButton,
    Segmented,
    Skeleton
  ],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationsPage implements OnInit {
  private readonly api = inject(NotificationsApi);
  private readonly unread = inject(NotificationsUnreadService);
  private readonly auth = inject(AuthenticateService);
  private readonly router = inject(Router);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly segments = SEGMENTS;
  protected readonly segment = signal<Segment>('all');
  protected readonly notifications = signal<readonly AppNotification[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly markingAll = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);

  private readonly page = signal(1);
  private readonly totalPages = signal(0);
  private readonly marking = new Set<number>();

  protected readonly unreadCount = this.unread.unreadCount;

  protected readonly canMarkRead = this.auth.hasPermission(
    PERMISSIONS.notificationsMarkAsRead
  );

  protected readonly canMarkAll = computed(
    () => this.auth.hasPermission(PERMISSIONS.notificationsMarkAllAsRead)
  );

  protected readonly hasUnread = computed(() => this.unreadCount() > 0);

  protected readonly state = computed<ListState>(() => {
    if (this.forbidden()) {
      return 'forbidden';
    }

    if (this.loading()) {
      return 'loading';
    }

    if (this.error()) {
      return 'error';
    }

    if (this.notifications().length > 0) {
      return 'ready';
    }

    return this.segment() === 'all' ? 'empty' : 'no-results';
  });

  protected readonly hasMore = computed(() => this.page() < this.totalPages());

  ngOnInit(): void {
    this.load();
  }

  protected selectSegment(value: string | null): void {
    const next: Segment =
      value === 'unread' ? 'unread' : value === 'read' ? 'read' : 'all';

    if (next === this.segment()) {
      return;
    }

    this.segment.set(next);
    this.load();
  }

  protected refresh(): void {
    this.load();
    this.unread.refresh();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.forbidden.set(false);
    this.page.set(1);

    this.api
      .getNotifications(this.query(1))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loading.set(false);
          this.totalPages.set(result.totalPages);
          this.notifications.set(result.items);
        },
        error: (error: unknown) => {
          this.loading.set(false);

          if (errorStatus(error) === 403) {
            this.forbidden.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) {
      return;
    }

    this.loadingMore.set(true);

    this.api
      .getNotifications(this.query(this.page() + 1))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loadingMore.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.notifications.update((items) => [...items, ...result.items]);
        },
        error: (error: unknown) => {
          this.loadingMore.set(false);
          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  /**
   * Marks an unread row read, then follows its booking link. A failed read is
   * reported but does not trap the user on the list.
   */
  protected open(notification: AppNotification): void {
    const link = notificationDeepLink(notification);

    if (notification.isRead || !this.canMarkRead || this.marking.has(notification.id)) {
      this.go(link);
      return;
    }

    this.marking.add(notification.id);

    this.api
      .markRead(notification.id)
      .pipe(
        finalize(() => this.marking.delete(notification.id)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.unread.refresh();

          if (this.segment() === 'unread') {
            this.load();
          } else {
            this.notifications.update((items) =>
              items.map((item) =>
                item.id === notification.id
                  ? { ...item, isRead: true, readAt: new Date().toISOString() }
                  : item
              )
            );
          }

          this.go(link);
        },
        error: (error: unknown) => {
          this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
          this.go(link);
        }
      });
  }

  protected markAllAsRead(): void {
    if (this.markingAll() || !this.canMarkAll()) {
      return;
    }

    this.markingAll.set(true);

    this.api
      .markAllAsRead()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.markingAll.set(false);
          this.snackbar.show('همهٔ اعلان‌ها خوانده شد.', { tone: 'success' });
          this.unread.refresh();
          this.load();
        },
        error: (error: unknown) => {
          this.markingAll.set(false);
          this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
        }
      });
  }

  protected titleOf(notification: AppNotification): string {
    return notificationPresentation(notification.type).title;
  }

  protected descriptionOf(notification: AppNotification): string {
    return notificationPresentation(notification.type).description;
  }

  protected iconOf(notification: AppNotification) {
    return notificationPresentation(notification.type).icon;
  }

  protected toneOf(notification: AppNotification) {
    return notificationPresentation(notification.type).tone;
  }

  protected timeOf(notification: AppNotification): string {
    return (
      formatInstantForViewer(asUtcInstant(notification.createdAt), 'dateTime') ?? '—'
    );
  }

  protected badgeOf(notification: AppNotification): string {
    return notification.isRead ? 'خوانده‌شده' : 'خوانده‌نشده';
  }

  protected unreadCountLabel(): string {
    return toPersianDigits(this.unreadCount());
  }

  protected goHome(): void {
    void this.router.navigateByUrl('/customer/bookings');
  }

  private query(page: number) {
    return {
      page,
      pageSize: PAGE_SIZE,
      ...(this.segment() === 'unread' ? { isRead: false } : {}),
      ...(this.segment() === 'read' ? { isRead: true } : {})
    };
  }

  private go(link: string | null): void {
    if (link) {
      void this.router.navigateByUrl(link);
    }
  }
}
