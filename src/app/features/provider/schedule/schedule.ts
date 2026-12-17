import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { formatTimeRange, timeOnlyToMinutes } from '../../../shared/utils/datetime';
import { formatJalali } from '../../../shared/utils/calendar';
import { normalizeDigits, toPersianDigits } from '../../../shared/i18n/digits';
import { WEEK_DAY_LABELS } from '../../../shared/i18n/labels';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { Dialog } from '../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { Segmented, SegmentedOption } from '../../../shared/ui/segmented/segmented';
import { Select, SelectOption } from '../../../shared/ui/select/select';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';
import { Toggle } from '../../../shared/ui/toggle/toggle';
import { ProviderProfileApi } from '../provider-profile.api';
import { ProviderScheduleApi } from '../provider-schedule.api';
import {
  ProviderProfile,
  ProviderScheduleException,
  ProviderWeekDay,
  ProviderWorkingRange
} from '../provider.models';
import { addDays, dayLabel, zoneTodayIso } from '../provider-time';

type LoadState = 'loading' | 'ready' | 'error' | 'forbidden';

interface DayGroup {
  readonly day: ProviderWeekDay;
  readonly label: string;
  readonly ranges: readonly ProviderWorkingRange[];
}

/** Saturday → Friday, mapped strictly from the raw `DayOfWeek` wire names. */
const WEEK_ORDER: readonly ProviderWeekDay[] = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday'
];

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const EXCEPTION_WINDOW_DAYS = 60;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `HH:mm` or `HH:mm:ss` (input) → the API's `TimeOnly` (`HH:mm:ss`). */
function toTimeOnly(value: string): string | null {
  const match = TIME_RE.exec(value.trim());

  return match ? `${pad(Number(match[1]))}:${match[2]}:00` : null;
}

/**
 * Working schedule and exceptions `/provider/schedule` — Slice 7.5.
 *
 * The weekly tab shows every range verbatim in the provider's wall clock: a
 * `TimeOnly` is never converted, and the page says «به وقت شما» once. Days are
 * grouped from Saturday to Friday by the raw `dayOfWeek` value, not by index.
 *
 * Ranges are added and edited in a sheet (`dayOfWeek`, `startTime`, `endTime`),
 * with one client rule (`startTime < endTime`) and inline `409` handling for an
 * overlap or for bookings that would be affected. Every mutation refetches
 * `GetMySchedule`, so the page never guesses the new state.
 *
 * The exceptions tab reads a 60-day window as provider-local `DateOnly` days and
 * posts `SetException` with either `isClosed: true` or one custom range.
 */
@Component({
  selector: 'app-provider-schedule-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Badge,
    Button,
    Card,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Segmented,
    Select,
    Sheet,
    Skeleton,
    TextField,
    Toggle
  ],
  templateUrl: './schedule.html',
  styleUrl: './schedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SchedulePage implements OnInit {
  private readonly scheduleApi = inject(ProviderScheduleApi);
  private readonly profileApi = inject(ProviderProfileApi);
  private readonly auth = inject(AuthenticateService);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<LoadState>('loading');
  protected readonly loadError = signal<string | null>(null);
  protected readonly profile = signal<ProviderProfile | null>(null);
  protected readonly ranges = signal<readonly ProviderWorkingRange[]>([]);

  protected readonly tabs: readonly SegmentedOption[] = [
    { value: 'weekly', label: 'برنامهٔ هفتگی' },
    { value: 'exceptions', label: 'استثناها و تعطیلی‌ها' }
  ];
  protected readonly tab = signal<string>('weekly');

  protected readonly dayOptions: readonly SelectOption[] = WEEK_ORDER.map((day) => ({
    value: day,
    label: WEEK_DAY_LABELS[day]
  }));

  protected readonly dayGroups = computed<readonly DayGroup[]>(() => {
    const ranges = this.ranges();

    return WEEK_ORDER.map((day) => ({
      day,
      label: WEEK_DAY_LABELS[day],
      ranges: ranges
        .filter((range) => range.dayOfWeek === day)
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    }));
  });

  protected readonly totalRanges = computed(() => this.ranges().length);

  /* Range sheet ------------------------------------------------------------ */

  protected readonly rangeSheetOpen = signal(false);
  protected readonly editingRange = signal<ProviderWorkingRange | null>(null);
  protected readonly rangeSaving = signal(false);
  protected readonly rangeError = signal<string | null>(null);
  protected readonly rangeDay = new FormControl('Saturday', {
    nonNullable: true,
    validators: [Validators.required]
  });
  protected readonly rangeStart = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(TIME_RE)]
  });
  protected readonly rangeEnd = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(TIME_RE)]
  });

  protected readonly actionsOpen = signal(false);
  protected readonly selectedRange = signal<ProviderWorkingRange | null>(null);
  protected readonly actionRunning = signal(false);

  /* Exceptions ------------------------------------------------------------- */

  protected readonly exceptions = signal<readonly ProviderScheduleException[]>([]);
  protected readonly exceptionsLoading = signal(false);
  protected readonly exceptionsError = signal<string | null>(null);
  protected readonly exceptionsLoaded = signal(false);

  protected readonly exceptionOpen = signal(false);
  protected readonly editingException = signal<ProviderScheduleException | null>(null);
  protected readonly exceptionSaving = signal(false);
  protected readonly exceptionError = signal<string | null>(null);
  protected readonly exceptionClosed = signal(true);
  protected readonly exceptionDate = new FormControl('', { nonNullable: true });
  protected readonly exceptionStart = new FormControl('', { nonNullable: true });
  protected readonly exceptionEnd = new FormControl('', { nonNullable: true });
  protected readonly dateOptions = signal<readonly SelectOption[]>([]);

  protected readonly removeOpen = signal(false);
  protected readonly removing = signal(false);

  private today = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.loadError.set(null);

    this.profileApi
      .getMyProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.today = zoneTodayIso(profile.timeZoneId);
          this.loadSchedule();
        },
        error: (error: unknown) => this.failState(error)
      });
  }

  protected loadSchedule(): void {
    this.scheduleApi
      .getMySchedule()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (schedule) => {
          this.ranges.set(schedule.ranges);
          this.state.set('ready');

          if (this.tab() === 'exceptions' && !this.exceptionsLoaded()) {
            this.loadExceptions();
          }
        },
        error: (error: unknown) => this.failState(error)
      });
  }

  protected selectTab(value: string | null): void {
    if (!value) {
      return;
    }

    this.tab.set(value);

    if (value === 'exceptions' && !this.exceptionsLoaded() && !this.exceptionsLoading()) {
      this.loadExceptions();
    }
  }

  protected timeRange(range: ProviderWorkingRange): string {
    return formatTimeRange(range.startTime, range.endTime);
  }

  protected dayLabelOf(day: ProviderWeekDay): string {
    return WEEK_DAY_LABELS[day] ?? day;
  }

  /* Range actions ---------------------------------------------------------- */

  protected canAdd(): boolean {
    return this.auth.hasPermission(PERMISSIONS.schedulesAddWorkingTimeRange);
  }

  protected canUpdate(): boolean {
    return this.auth.hasPermission(PERMISSIONS.schedulesUpdateWorkingTimeRange);
  }

  protected canToggle(): boolean {
    return (
      this.auth.hasPermission(PERMISSIONS.schedulesEnableWorkingTimeRangeById) &&
      this.auth.hasPermission(PERMISSIONS.schedulesDisableWorkingTimeRangeById)
    );
  }

  protected openAddRange(day: ProviderWeekDay): void {
    this.editingRange.set(null);
    this.rangeDay.setValue(day);
    this.rangeStart.setValue('');
    this.rangeEnd.setValue('');
    this.rangeStart.markAsUntouched();
    this.rangeEnd.markAsUntouched();
    this.rangeError.set(null);
    this.rangeSheetOpen.set(true);
  }

  protected openEditRange(range: ProviderWorkingRange): void {
    this.actionsOpen.set(false);
    this.editingRange.set(range);
    this.rangeDay.setValue(range.dayOfWeek);
    this.rangeStart.setValue(range.startTime.slice(0, 5));
    this.rangeEnd.setValue(range.endTime.slice(0, 5));
    this.rangeStart.markAsUntouched();
    this.rangeEnd.markAsUntouched();
    this.rangeError.set(null);
    this.rangeSheetOpen.set(true);
  }

  protected saveRange(): void {
    if (this.rangeSaving()) {
      return;
    }

    this.rangeStart.setValue(normalizeDigits(this.rangeStart.value).trim());
    this.rangeEnd.setValue(normalizeDigits(this.rangeEnd.value).trim());
    this.rangeStart.markAsTouched();
    this.rangeEnd.markAsTouched();

    if (this.rangeStart.invalid || this.rangeEnd.invalid) {
      this.rangeError.set('ساعت شروع و پایان را به شکل ۰۹:۳۰ وارد کنید.');
      return;
    }

    const start = toTimeOnly(this.rangeStart.value);
    const end = toTimeOnly(this.rangeEnd.value);

    if (!start || !end) {
      this.rangeError.set('ساعت شروع و پایان را به شکل ۰۹:۳۰ وارد کنید.');
      return;
    }

    const startMinutes = timeOnlyToMinutes(start) ?? 0;
    const endMinutes = timeOnlyToMinutes(end) ?? 0;

    if (startMinutes >= endMinutes) {
      this.rangeError.set('ساعت پایان باید بعد از ساعت شروع باشد.');
      return;
    }

    this.rangeSaving.set(true);
    this.rangeError.set(null);

    const day = this.rangeDay.value as ProviderWeekDay;
    const editing = this.editingRange();
    const request =
      editing === null
        ? this.scheduleApi.addRange(day, start, end)
        : this.scheduleApi.updateRange(editing.id, day, start, end);

    request.subscribe({
      next: () => {
        this.rangeSaving.set(false);
        this.rangeSheetOpen.set(false);
        this.snackbar.show(editing === null ? 'بازهٔ کاری اضافه شد.' : 'بازهٔ کاری ذخیره شد.', {
          tone: 'success'
        });
        this.loadSchedule();
      },
      error: (error: unknown) => {
        this.rangeSaving.set(false);
        this.rangeError.set(
          errorStatus(error) === 409
            ? 'این بازه با بازهٔ فعال دیگری در همان روز هم‌پوشانی دارد یا نوبتی با آن تداخل دارد.'
            : toApiErrorMessage(error)
        );
      }
    });
  }

  protected openActions(range: ProviderWorkingRange): void {
    this.selectedRange.set(range);
    this.actionsOpen.set(true);
  }

  protected closeActions(): void {
    this.actionsOpen.set(false);
    this.selectedRange.set(null);
  }

  protected toggleRange(activate: boolean): void {
    const range = this.selectedRange();

    if (!range || this.actionRunning()) {
      return;
    }

    this.actionRunning.set(true);

    const request = activate
      ? this.scheduleApi.enableRange(range.id)
      : this.scheduleApi.disableRange(range.id);

    request.subscribe({
      next: () => {
        this.actionRunning.set(false);
        this.closeActions();
        this.snackbar.show(activate ? 'بازهٔ کاری فعال شد.' : 'بازهٔ کاری غیرفعال شد.', {
          tone: 'success'
        });
        this.loadSchedule();
      },
      error: (error: unknown) => {
        this.actionRunning.set(false);
        this.closeActions();
        this.snackbar.show(
          errorStatus(error) === 409
            ? 'این بازه با نوبت‌های ثبت‌شده تداخل دارد؛ ابتدا آن نوبت‌ها را جابه‌جا کنید.'
            : toApiErrorMessage(error),
          { tone: 'error' }
        );
      }
    });
  }

  /* Exceptions ------------------------------------------------------------- */

  protected canSetException(): boolean {
    return this.auth.hasPermission(PERMISSIONS.schedulesSetScheduleException);
  }

  protected canRemoveException(): boolean {
    return this.auth.hasPermission(PERMISSIONS.schedulesRemoveScheduleException);
  }

  protected loadExceptions(): void {
    this.exceptionsLoading.set(true);
    this.exceptionsError.set(null);

    const from = this.today || zoneTodayIso(this.profile()?.timeZoneId);
    const to = addDays(from, EXCEPTION_WINDOW_DAYS - 1);

    this.scheduleApi
      .getExceptions(from, to)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (exceptions) => {
          this.exceptions.set(
            exceptions.slice().sort((a, b) => a.date.localeCompare(b.date))
          );
          this.exceptionsLoading.set(false);
          this.exceptionsLoaded.set(true);
        },
        error: (error: unknown) => {
          this.exceptionsLoading.set(false);
          this.exceptionsError.set(toApiErrorMessage(error));
        }
      });
  }

  protected exceptionTitle(exception: ProviderScheduleException): string {
    return dayLabel(exception.date);
  }

  protected exceptionRanges(exception: ProviderScheduleException): string {
    return exception.ranges
      .map((range) => formatTimeRange(range.startTime, range.endTime))
      .join('، ');
  }

  protected openAddException(): void {
    const today = this.today;

    this.dateOptions.set(
      Array.from({ length: EXCEPTION_WINDOW_DAYS }, (_, index) => {
        const value = addDays(today, index);

        return { value, label: formatJalali(value, 'date') };
      })
    );

    this.editingException.set(null);
    this.exceptionDate.setValue(today);
    this.exceptionClosed.set(true);
    this.exceptionStart.setValue('');
    this.exceptionEnd.setValue('');
    this.exceptionError.set(null);
    this.exceptionOpen.set(true);
  }

  protected openEditException(exception: ProviderScheduleException): void {
    const days = Array.from({ length: EXCEPTION_WINDOW_DAYS }, (_, index) => {
      const value = addDays(this.today, index);

      return { value, label: formatJalali(value, 'date') };
    });

    this.dateOptions.set(days);
    this.editingException.set(exception);
    this.exceptionDate.setValue(exception.date);
    this.exceptionClosed.set(exception.isClosed);
    this.exceptionStart.setValue(exception.ranges[0]?.startTime.slice(0, 5) ?? '');
    this.exceptionEnd.setValue(exception.ranges[0]?.endTime.slice(0, 5) ?? '');
    this.exceptionError.set(null);
    this.exceptionOpen.set(true);
  }

  protected saveException(): void {
    if (this.exceptionSaving()) {
      return;
    }

    this.exceptionError.set(null);

    let customHours: { startTime: string; endTime: string }[] | null = null;

    if (!this.exceptionClosed()) {
      this.exceptionStart.setValue(normalizeDigits(this.exceptionStart.value).trim());
      this.exceptionEnd.setValue(normalizeDigits(this.exceptionEnd.value).trim());

      const start = toTimeOnly(this.exceptionStart.value);
      const end = toTimeOnly(this.exceptionEnd.value);

      if (!start || !end) {
        this.exceptionError.set('ساعت‌های ویژه را به شکل ۰۹:۳۰ وارد کنید.');
        return;
      }

      if ((timeOnlyToMinutes(start) ?? 0) >= (timeOnlyToMinutes(end) ?? 0)) {
        this.exceptionError.set('ساعت پایان باید بعد از ساعت شروع باشد.');
        return;
      }

      customHours = [{ startTime: start, endTime: end }];
    }

    this.exceptionSaving.set(true);

    this.scheduleApi
      .setException({
        date: this.exceptionDate.value,
        isClosed: this.exceptionClosed(),
        customHours
      })
      .subscribe({
        next: () => {
          this.exceptionSaving.set(false);
          this.exceptionOpen.set(false);
          this.snackbar.show('استثنای روز ذخیره شد.', { tone: 'success' });
          this.loadExceptions();
        },
        error: (error: unknown) => {
          this.exceptionSaving.set(false);
          this.showExceptionError(error);
        }
      });
  }

  protected askRemove(exception: ProviderScheduleException): void {
    this.editingException.set(exception);
    this.removeOpen.set(true);
  }

  protected confirmRemove(): void {
    const exception = this.editingException();

    if (!exception || this.removing()) {
      return;
    }

    this.removing.set(true);

    this.scheduleApi.removeException(exception.id).subscribe({
      next: () => {
        this.removing.set(false);
        this.removeOpen.set(false);
        this.snackbar.show('استثنا حذف شد.', { tone: 'success' });
        this.loadExceptions();
      },
      error: (error: unknown) => {
        this.removing.set(false);
        this.removeOpen.set(false);
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected retryExceptions(): void {
    this.loadExceptions();
  }

  protected goHome(): void {
    this.load();
  }

  /** `409` means bookings occupy the date; say that instead of a generic error. */
  private showExceptionError(error: unknown): void {
    this.exceptionError.set(
      errorStatus(error) === 409
        ? 'در این تاریخ نوبت ثبت‌شده وجود دارد؛ ابتدا آن نوبت را جابه‌جا یا لغو کنید.'
        : toApiErrorMessage(error)
    );
  }

  private failState(error: unknown): void {
    if (errorStatus(error) === 403) {
      this.state.set('forbidden');
      return;
    }

    this.state.set('error');
    this.loadError.set(toApiErrorMessage(error));
  }

  /** Kept for the template: «۱ بازه» with a Persian numeral. */
  protected rangeCount(): string {
    return `${toPersianDigits(this.totalRanges())} بازه`;
  }
}
