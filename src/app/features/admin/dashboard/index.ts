import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { toApiErrorMessage } from '../../../core/api/api-error';
import { EMPTY_LABEL } from '../../../shared/i18n/labels';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Card } from '../../../shared/ui/card/card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ListItem } from '../../../shared/ui/list-item/list-item';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { HealthCheck, HealthCheckService } from './health-check.service';

interface StatusView {
  readonly label: string;
  readonly tone: BadgeTone;
}

interface HealthEntryView {
  readonly name: string;
  readonly status: StatusView;
  readonly duration: string;
}

/** Service identifiers → Persian names; an unknown name is shown verbatim. */
const SERVICE_LABELS: Readonly<Record<string, string>> = {
  'sql-server': 'پایگاه داده',
  redis: 'ردیس',
  'disk-space': 'فضای دیسک',
  'server-memory': 'حافظهٔ سرور',
  endpoint: 'نقطهٔ پایانی'
};

const STATUS_BY_VALUE: Readonly<Record<string, StatusView>> = {
  healthy: { label: 'سالم', tone: 'success' },
  degraded: { label: 'هشدار', tone: 'warning' },
  unhealthy: { label: 'ناسالم', tone: 'danger' }
};

const UNKNOWN_STATUS: StatusView = { label: 'نامشخص', tone: 'neutral' };

/** Raw health status → Persian label + tone; never colour alone (§19.4). */
export function statusView(status: string | null | undefined): StatusView {
  const key = (status ?? '').trim().toLowerCase();

  return STATUS_BY_VALUE[key] ?? UNKNOWN_STATUS;
}

/** `00:00:00.1234567` → «۱۲۳ میلی‌ثانیه»; unparseable → empty (omitted row meta). */
export function formatHealthDuration(duration: string | null | undefined): string {
  const match = /^(\d+):(\d{2}):(\d{2})(?:\.(\d+))?$/.exec((duration ?? '').trim());

  if (!match) {
    return '';
  }

  const milliseconds =
    Number(match[1]) * 3_600_000 +
    Number(match[2]) * 60_000 +
    Number(match[3]) * 1_000 +
    Math.round(Number(`0.${match[4] ?? '0'}`) * 1_000);

  return `${toPersianDigits(Math.round(milliseconds))} میلی‌ثانیه`;
}

/**
 * Admin health dashboard — design system §12.3, plan §26.7 step 15.
 *
 * Renders strictly from `HealthCheckService.getHealthChecks()`: one card per
 * reported check and one row per reported entry, each with the API's own status
 * text mapped to Persian. Nothing is counted, averaged or invented — there is no
 * metric in this screen that is not in the response.
 */
@Component({
  selector: 'app-index',
  standalone: true,
  imports: [Badge, Card, EmptyState, ErrorState, ListItem, Skeleton],
  templateUrl: './index.html',
  styleUrl: './index.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Index implements OnInit {
  private readonly healthService = inject(HealthCheckService);
  private readonly destroyRef = inject(DestroyRef);

  private subscription?: Subscription;

  protected readonly checks = signal<readonly HealthCheck[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /**
   * One row per reported entry, deduplicated by name. The backend registers one
   * entry per check (sql-server, disk-space, server-memory, redis), so a check's
   * own status is only used when a check reports no entries at all.
   */
  protected readonly entries = computed<readonly HealthEntryView[]>(() => {
    const seen = new Set<string>();
    const rows: HealthEntryView[] = [];

    for (const check of this.checks()) {
      const reported = check.entries?.length
        ? check.entries
        : [{ name: check.name, status: check.status, duration: null }];

      for (const entry of reported) {
        if (seen.has(entry.name)) {
          continue;
        }

        seen.add(entry.name);
        rows.push({
          name: SERVICE_LABELS[entry.name?.toLowerCase()] ?? entry.name,
          status: statusView(entry.status),
          duration: formatHealthDuration(entry.duration)
        });
      }
    }

    return rows;
  });

  protected readonly overall = computed<StatusView>(() => {
    const statuses = this.checks().map((check) => statusView(check.status));

    if (statuses.length === 0) {
      return UNKNOWN_STATUS;
    }

    if (statuses.some((status) => status.tone === 'danger')) {
      return STATUS_BY_VALUE['unhealthy'];
    }

    if (statuses.some((status) => status.tone === 'warning')) {
      return STATUS_BY_VALUE['degraded'];
    }

    return statuses.every((status) => status.tone === 'success')
      ? STATUS_BY_VALUE['healthy']
      : UNKNOWN_STATUS;
  });

  /** Newest reported check time; the response is the only source. */
  protected readonly lastChecked = computed(() => {
    const times = this.checks()
      .map((check) => Date.parse(check.lastExecuted))
      .filter((value) => !Number.isNaN(value));

    if (times.length === 0) {
      return EMPTY_LABEL;
    }

    return formatInstantForViewer(new Date(Math.max(...times)).toISOString(), 'dateTime') ?? EMPTY_LABEL;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.subscription?.unsubscribe();

    this.loading.set(true);
    this.error.set(null);

    this.subscription = this.healthService
      .getHealthChecks()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (checks) => {
          this.checks.set(checks ?? []);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.checks.set([]);
          this.error.set(toApiErrorMessage(error));
          this.loading.set(false);
        }
      });
  }
}
