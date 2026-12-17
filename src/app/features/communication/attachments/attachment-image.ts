import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { CommunicationApi } from '../communication.api';
import { MessageAttachment } from '../communication.models';
import { createObjectUrl, revokeObjectUrl } from './attachment-url';

/**
 * Protected image attachment — Slice 7.7, guide §10.5.
 *
 * Bytes are fetched through `CommunicationApi.downloadAttachment` (cookie
 * session, `SILENT_HTTP_ERRORS`, `responseType: 'blob'`) and exposed only
 * through an object URL created here. The URL is revoked when the component
 * is destroyed or reloaded, so the lightbox and the thumbnail share one
 * lifetime and no blob leaks. A failed image shows a Persian fallback with a
 * retry; the thumbnail opens a bottom-sheet lightbox with a download action.
 */
@Component({
  selector: 'app-attachment-image',
  standalone: true,
  imports: [Button, Icon, Sheet, Skeleton],
  templateUrl: './attachment-image.html',
  styleUrl: './attachment-image.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AttachmentImage implements OnInit {
  readonly attachment = input.required<MessageAttachment>();

  private readonly api = inject(CommunicationApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly url = signal<string | null>(null);
  protected readonly viewerOpen = signal(false);

  private objectUrl: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.release());
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.release();
    this.loading.set(true);
    this.failed.set(false);

    this.api
      .downloadAttachment(this.attachment().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          const objectUrl = createObjectUrl(blob);

          this.loading.set(false);

          if (!objectUrl) {
            this.failed.set(true);
            return;
          }

          this.objectUrl = objectUrl;
          this.url.set(objectUrl);
        },
        error: () => {
          this.loading.set(false);
          this.failed.set(true);
        }
      });
  }

  protected openViewer(): void {
    if (this.url()) {
      this.viewerOpen.set(true);
    }
  }

  protected download(): void {
    const url = this.url();

    if (!url) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = this.attachment().originalFileName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  protected alt(): string {
    return `تصویر پیوست: ${this.attachment().originalFileName}`;
  }

  protected openLabel(): string {
    return `نمایش تصویر ${this.attachment().originalFileName}`;
  }

  private release(): void {
    if (this.objectUrl) {
      revokeObjectUrl(this.objectUrl);
      this.objectUrl = null;
    }

    this.url.set(null);
  }
}
