import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { PageChromeService } from '../../../core/ui/page-chrome.service';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { asUtcInstant } from '../../../shared/utils/datetime';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { Textarea } from '../../../shared/ui/textarea/textarea';
import { AttachmentImage } from '../attachments/attachment-image';
import {
  attachmentErrorMessage,
  formatFileSize,
  validateAttachmentSelection
} from '../attachments/attachment-rules';
import { createObjectUrl, revokeObjectUrl } from '../attachments/attachment-url';
import { CommunicationApi } from '../communication.api';
import {
  ConversationDetails,
  MAX_MESSAGE_LENGTH,
  Message
} from '../communication.models';

type ThreadState = 'loading' | 'ready' | 'error' | 'forbidden' | 'not-found';

interface SelectedFile {
  readonly key: string;
  readonly file: File;
  readonly previewUrl: string | null;
}

const PAGE_SIZE = 50;
const COUNTER_THRESHOLD = 1800;

/**
 * Conversation thread — `/customer/messages/:id` and `/provider/messages/:id`,
 * Slice 7.7, plan ADR-10.
 *
 * Page 1 of `GET /{id}/messages` is the latest chunk in chronological order;
 * older pages are prepended. Opening the thread and finding a newer message
 * from the other party both call `POST /{id}/read` silently. Sending clears the
 * composer only after the server accepts the message, then refetches page 1 —
 * there is no permanent optimistic bubble and no claimed real-time push.
 *
 * A non-participant `404` renders «این گفت‌وگو یافت نشد.» exactly like a
 * missing conversation, matching the backend's non-disclosure rule.
 */
@Component({
  selector: 'app-conversation-page',
  standalone: true,
  imports: [
    AttachmentImage,
    Avatar,
    Button,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Icon,
    IconButton,
    Skeleton,
    Textarea
  ],
  templateUrl: './conversation.html',
  styleUrl: './conversation.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConversationPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CommunicationApi);
  private readonly auth = inject(AuthenticateService);
  private readonly chrome = inject(PageChromeService);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  private readonly threadEnd = viewChild<ElementRef<HTMLElement>>('threadEnd');

  private readonly currentUserId = this.auth.getCurrentUser()?.id ?? null;

  protected readonly messagesBase =
    (this.route.snapshot.data['messagesBase'] as string) ?? '/customer/messages';

  protected readonly conversation = signal<ConversationDetails | null>(null);
  protected readonly messages = signal<readonly Message[]>([]);
  protected readonly loading = signal(true);
  protected readonly refreshing = signal(false);
  protected readonly loadingOlder = signal(false);
  protected readonly sending = signal(false);
  protected readonly uploadProgress = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);
  protected readonly notFound = signal(false);
  protected readonly sendError = signal<string | null>(null);
  protected readonly attachmentError = signal<string | null>(null);
  protected readonly selectedFiles = signal<readonly SelectedFile[]>([]);

  protected readonly maxLength = MAX_MESSAGE_LENGTH;
  protected readonly contentControl = new FormControl('', { nonNullable: true });

  private readonly contentText = signal('');

  private readonly page = signal(1);
  private readonly totalPages = signal(0);

  private conversationId: number | null = null;
  private lastKnownLatestId = 0;
  private markingRead = false;
  private fileCounter = 0;

  protected readonly contentLength = computed(() => this.contentText().length);

  protected readonly showCounter = computed(
    () => this.contentLength() >= COUNTER_THRESHOLD
  );

  protected readonly counterLabel = computed(
    () => `${toPersianDigits(this.contentLength())} / ${toPersianDigits(MAX_MESSAGE_LENGTH)}`
  );

  protected readonly canSend = computed(
    () =>
      !this.sending() &&
      (this.contentText().trim().length > 0 || this.selectedFiles().length > 0)
  );

  protected readonly uploadPercentLabel = computed(() =>
    toPersianDigits(this.uploadProgress() ?? 0)
  );

  protected readonly hasOlder = computed(() => this.page() < this.totalPages());

  protected readonly counterpartyName = computed(() => {
    const conversation = this.conversation();

    return conversation ? this.nameFrom(conversation) : 'گفت‌وگو';
  });

  protected readonly state = computed<ThreadState>(() => {
    if (this.notFound()) {
      return 'not-found';
    }

    if (this.forbidden()) {
      return 'forbidden';
    }

    if (this.loading()) {
      return 'loading';
    }

    if (this.error()) {
      return 'error';
    }

    return 'ready';
  });

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id') ?? '';
    const parsed = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }

    this.conversationId = parsed;

    this.contentControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.contentText.set(value ?? ''));

    this.chrome.setRefresh({
      label: 'به‌روزرسانی گفت‌وگو',
      run: () => this.refresh()
    });

    this.destroyRef.onDestroy(() => {
      this.chrome.reset();
      this.clearSelectedFiles();
    });

    this.addFocusRefresh();
    this.load();
  }

  protected load(): void {
    const id = this.conversationId;

    if (!id) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.forbidden.set(false);
    this.notFound.set(false);

    forkJoin({
      details: this.api.getConversation(id),
      messages: this.api.getMessages(id, { page: 1, pageSize: PAGE_SIZE })
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ details, messages }) => {
          this.loading.set(false);
          this.conversation.set(details);
          this.chrome.setTitle(this.nameFrom(details));
          this.page.set(messages.page);
          this.totalPages.set(messages.totalPages);
          this.messages.set(messages.items);

          const latest = messages.items[messages.items.length - 1] ?? null;
          this.lastKnownLatestId = latest?.id ?? 0;

          if (details.unreadCount > 0) {
            this.markRead();
          }

          this.scrollToEnd();
        },
        error: (error: unknown) => {
          this.loading.set(false);

          const status = errorStatus(error);

          if (status === 404) {
            this.notFound.set(true);
            return;
          }

          if (status === 403) {
            this.forbidden.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  /** Explicit refresh (reports failures) or silent focus/visibility refresh. */
  protected refresh(silent = false): void {
    const id = this.conversationId;

    if (
      !id ||
      this.loading() ||
      this.refreshing() ||
      this.notFound() ||
      this.forbidden()
    ) {
      return;
    }

    this.refreshing.set(true);

    this.api
      .getMessages(id, { page: 1, pageSize: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.refreshing.set(false);
          this.error.set(null);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.messages.set(result.items);
          this.trackLatest(result.items);
          this.scrollToEnd();
        },
        error: (error: unknown) => {
          this.refreshing.set(false);

          const status = errorStatus(error);

          if (status === 404) {
            this.notFound.set(true);
            return;
          }

          if (status === 403) {
            this.forbidden.set(true);
            return;
          }

          if (!silent) {
            this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
          }
        }
      });
  }

  protected loadOlder(): void {
    const id = this.conversationId;

    if (!id || this.loadingOlder() || !this.hasOlder()) {
      return;
    }

    this.loadingOlder.set(true);

    this.api
      .getMessages(id, { page: this.page() + 1, pageSize: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loadingOlder.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.messages.update((current) => {
            const ids = new Set(current.map((message) => message.id));

            return [
              ...result.items.filter((message) => !ids.has(message.id)),
              ...current
            ];
          });
        },
        error: (error: unknown) => {
          this.loadingOlder.set(false);
          this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
        }
      });
  }

  protected send(): void {
    if (this.sending()) {
      return;
    }

    const id = this.conversationId;

    if (!id) {
      return;
    }

    const raw = this.contentControl.value;
    const content = raw.trim();
    const files = this.selectedFiles().map((item) => item.file);

    if (content.length === 0 && files.length === 0) {
      this.sendError.set('پیام نمی‌تواند خالی باشد.');
      return;
    }

    if (raw.length > MAX_MESSAGE_LENGTH) {
      this.sendError.set('متن پیام نباید بیشتر از ۲۰۰۰ نویسه باشد.');
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);
    this.attachmentError.set(null);
    this.uploadProgress.set(null);

    if (files.length === 0) {
      this.api
        .sendMessage(id, content)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => this.handleSendSuccess(),
          error: (error: unknown) => this.handleSendError(error)
        });
      return;
    }

    this.api
      .sendMessageWithAttachments(id, content, files)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.kind === 'progress') {
            this.uploadProgress.set(event.percent);
            return;
          }

          this.handleSendSuccess();
        },
        error: (error: unknown) => this.handleSendError(error)
      });
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    input.value = '';

    if (files.length === 0) {
      return;
    }

    this.attachmentError.set(null);

    const result = validateAttachmentSelection(this.selectedFiles().length, files);

    if (result.error) {
      this.attachmentError.set(attachmentErrorMessage(result.error));
      return;
    }

    const additions = result.accepted.map((file) => this.toSelectedFile(file));

    this.selectedFiles.update((current) => [...current, ...additions]);
  }

  protected removeSelected(key: string): void {
    const target = this.selectedFiles().find((item) => item.key === key);

    if (target) {
      revokeObjectUrl(target.previewUrl);
    }

    this.selectedFiles.update((items) => items.filter((item) => item.key !== key));
    this.attachmentError.set(null);
  }

  protected openFilePicker(input: HTMLInputElement): void {
    input.click();
  }

  protected isOwn(message: Message): boolean {
    return message.senderUserId === this.currentUserId;
  }

  protected timeOf(value: string): string {
    return formatInstantForViewer(asUtcInstant(value), 'dateTime') ?? '—';
  }

  protected sizeOf(file: File): string {
    return formatFileSize(file.size);
  }

  protected goToMessages(): void {
    void this.router.navigateByUrl(this.messagesBase);
  }

  private nameFrom(details: ConversationDetails): string {
    const other = details.participants.find(
      (participant) => participant.userId !== this.currentUserId
    );

    return other?.name?.trim() || 'گفت‌وگو';
  }

  private trackLatest(items: readonly Message[]): void {
    const latest = items[items.length - 1] ?? null;

    if (!latest) {
      return;
    }

    const isNewer = latest.id > this.lastKnownLatestId;
    const fromOther = latest.senderUserId !== this.currentUserId;

    this.lastKnownLatestId = Math.max(this.lastKnownLatestId, latest.id);

    if (isNewer && fromOther) {
      this.markRead();
    }
  }

  /** Marks the conversation read; `SILENT_HTTP_ERRORS` keeps failures quiet. */
  private markRead(): void {
    const id = this.conversationId;

    if (!id || this.markingRead) {
      return;
    }

    if (!this.auth.hasPermission(PERMISSIONS.messagesMarkConversationAsRead)) {
      return;
    }

    this.markingRead = true;

    this.api
      .markRead(id)
      .pipe(
        finalize(() => {
          this.markingRead = false;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.conversation.update((conversation) =>
            conversation ? { ...conversation, unreadCount: 0 } : conversation
          );
        },
        error: () => {
          // A transient read-marker failure never interrupts reading.
        }
      });
  }

  private handleSendSuccess(): void {
    this.sending.set(false);
    this.uploadProgress.set(null);
    this.contentControl.setValue('');
    this.contentText.set('');
    this.clearSelectedFiles();
    this.refresh();
  }

  private handleSendError(error: unknown): void {
    this.sending.set(false);
    this.uploadProgress.set(null);

    if (errorStatus(error) === 404) {
      this.notFound.set(true);
      return;
    }

    const message = toApiErrorMessage(error);

    this.sendError.set(message);
    this.snackbar.show(message, { tone: 'error' });
  }

  private toSelectedFile(file: File): SelectedFile {
    return {
      key: `attachment-${++this.fileCounter}`,
      file,
      previewUrl: createObjectUrl(file)
    };
  }

  private clearSelectedFiles(): void {
    for (const item of this.selectedFiles()) {
      revokeObjectUrl(item.previewUrl);
    }

    this.selectedFiles.set([]);
  }

  private addFocusRefresh(): void {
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

  private scrollToEnd(): void {
    afterNextRender(
      () => {
        const element = this.threadEnd()?.nativeElement;

        if (element && typeof element.scrollIntoView === 'function') {
          element.scrollIntoView({ block: 'end' });
        }
      },
      { injector: this.injector }
    );
  }
}
