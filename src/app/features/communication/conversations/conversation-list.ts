import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { asUtcInstant } from '../../../shared/utils/datetime';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { CommunicationApi } from '../communication.api';
import { ConversationSummary } from '../communication.models';

type ListState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

const PAGE_SIZE = 20;

/**
 * Conversations list — `/customer/messages` and `/provider/messages`,
 * Slice 7.7, plan ADR-10.
 *
 * The same component serves both mounts. The server already returns the rows
 * in recency order, so the page renders them as received and only appends the
 * next page. A row is navigated to the mount's own list path (`messagesBase`
 * from route data); nothing here assumes a specific area.
 *
 * Refresh is pull-based: an explicit action, plus a silent refresh on window
 * focus and when the page becomes visible. The backend exposes no message
 * push, so the screen never claims real-time delivery.
 */
@Component({
  selector: 'app-conversation-list-page',
  standalone: true,
  imports: [
    Avatar,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    ForbiddenState,
    IconButton,
    Skeleton
  ],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConversationListPage implements OnInit {
  private readonly api = inject(CommunicationApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly conversations = signal<readonly ConversationSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly refreshing = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);

  private readonly page = signal(1);
  private readonly totalPages = signal(0);

  protected readonly messagesBase =
    (this.route.snapshot.data['messagesBase'] as string) ?? '/customer/messages';

  protected readonly homePath =
    (this.route.snapshot.data['homePath'] as string) ?? '/customer/bookings';

  protected readonly hasMore = computed(() => this.page() < this.totalPages());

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

    return this.conversations().length > 0 ? 'ready' : 'empty';
  });

  ngOnInit(): void {
    this.load();

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const onFocus = (): void => this.refresh(true);
    const onVisibility = (): void => {
      if (document.visibilityState !== 'hidden') {
        this.refresh(true);
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.forbidden.set(false);
    this.page.set(1);

    this.api
      .getConversations({ page: 1, pageSize: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loading.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.conversations.set(result.items);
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

  /** Explicit refresh (shows errors) or silent focus/visibility refresh. */
  protected refresh(silent = false): void {
    if (this.loading() || this.refreshing()) {
      return;
    }

    this.refreshing.set(true);

    this.api
      .getConversations({ page: 1, pageSize: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.refreshing.set(false);
          this.error.set(null);
          this.forbidden.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.conversations.set(result.items);
        },
        error: (error: unknown) => {
          this.refreshing.set(false);

          if (errorStatus(error) === 403) {
            this.forbidden.set(true);
            return;
          }

          if (!silent) {
            this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
          }
        }
      });
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) {
      return;
    }

    this.loadingMore.set(true);

    this.api
      .getConversations({ page: this.page() + 1, pageSize: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loadingMore.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.conversations.update((items) => [...items, ...result.items]);
        },
        error: (error: unknown) => {
          this.loadingMore.set(false);
          this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
        }
      });
  }

  protected open(conversation: ConversationSummary): void {
    void this.router.navigate([this.messagesBase, conversation.id]);
  }

  protected goHome(): void {
    void this.router.navigateByUrl(this.homePath);
  }

  protected nameOf(conversation: ConversationSummary): string {
    return conversation.otherParticipantName.trim() || 'گفت‌وگو';
  }

  /**
   * Text preview, or «تصویر» for an attachment-only last message. The list DTO
   * has no attachment flag, so an empty preview with a timestamp can only be
   * an attachment-only message (empty text is rejected by the backend).
   */
  protected previewOf(conversation: ConversationSummary): string {
    const last = conversation.lastMessage?.trim();

    if (last) {
      return last;
    }

    return conversation.lastMessageAt ? 'تصویر' : 'هنوز پیامی نیست.';
  }

  protected timeOf(conversation: ConversationSummary): string {
    return (
      formatInstantForViewer(
        asUtcInstant(conversation.lastMessageAt ?? conversation.createdAt),
        'dateTime'
      ) ?? '—'
    );
  }

  protected hasUnread(conversation: ConversationSummary): boolean {
    return conversation.unreadCount > 0;
  }

  protected unreadLabel(conversation: ConversationSummary): string {
    return toPersianDigits(conversation.unreadCount);
  }
}
