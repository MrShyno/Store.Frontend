import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiResponse } from '../../../../core/api/api-response';
import { PaginatedResponse } from '../../../../core/api/paged-result';
import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../../core/permissions/permission-names';
import { AdminPageChrome } from '../../../../layouts/admin-layout/admin-page-chrome';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { buildGridifyParams } from '../../../../shared/utils/query-params';
import { formatJalali } from '../../../../shared/utils/calendar';
import { BadgeTone } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Chip } from '../../../../shared/ui/chip/chip';
import { Dialog } from '../../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { IconButton } from '../../../../shared/ui/icon-button/icon-button';
import { ListItem } from '../../../../shared/ui/list-item/list-item';
import { Segmented } from '../../../../shared/ui/segmented/segmented';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { User } from '../user.models';
import { UserService } from '../user.service';

/** Server default kept from the desktop list: ten rows per request. */
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

type PendingAction = 'delete' | 'disable' | 'enable' | 'revoke';

interface UserRow {
  readonly user: User;
  readonly name: string;
  readonly phone: string;
  readonly created: string;
  readonly status: string;
  readonly tone: BadgeTone;
}

/**
 * Admin users list — design system §12.2/§12.3, plan §26.7 step 14.
 *
 * A mobile list, not a shrunk table: grouped `app-list-item` rows, a debounced
 * search field, filters/sort in a bottom sheet, «بارگذاری بیشتر» instead of page
 * numbers, and one row action sheet per user. Every request goes through
 * `buildGridifyParams`, so the wire contract (`filter`, `orderBy`, `page`,
 * `pageSize`) is unchanged from the desktop screen.
 */
@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Card,
    Chip,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    IconButton,
    ListItem,
    Segmented,
    Select,
    Sheet,
    Skeleton,
    TextField
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserList implements OnInit, AfterViewInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(AuthenticateService);
  private readonly snackbar = inject(SnackbarService);
  private readonly router = inject(Router);
  private readonly chrome = inject(AdminPageChrome);
  private readonly destroyRef = inject(DestroyRef);

  private readonly createAction = viewChild<TemplateRef<unknown>>('createAction');

  protected readonly searchFieldOptions: readonly SelectOption[] = [
    { label: 'نام', value: 'firstName' },
    { label: 'نام خانوادگی', value: 'lastName' },
    { label: 'شمارهٔ موبایل', value: 'phone' },
    { label: 'کد ملی', value: 'nationalCode' }
  ];

  protected readonly orderFieldOptions: readonly SelectOption[] = [
    { label: 'تاریخ ایجاد', value: 'createdAt' },
    { label: 'نام', value: 'firstName' },
    { label: 'نام خانوادگی', value: 'lastName' }
  ];

  protected readonly directionOptions = [
    { label: 'جدیدترین', value: 'desc' },
    { label: 'قدیمی‌ترین', value: 'asc' }
  ] as const;

  // Read at call time, not cached at construction: the session's permission
  // list can still be empty when this page boots, and a cached `false` would
  // either hide an action for good or show one the user may not use.
  protected canView(): boolean {
    return this.auth.hasPermission(PERMISSIONS.usersGetUserById);
  }

  protected canEdit(): boolean {
    return this.auth.hasPermission(PERMISSIONS.usersUpdateUser);
  }

  protected canCreate(): boolean {
    return this.auth.hasPermission(PERMISSIONS.usersCreateUser);
  }

  protected canRemove(): boolean {
    return this.auth.hasPermission(PERMISSIONS.usersRemoveUser);
  }

  protected canToggle(): boolean {
    return this.auth.hasPermission(PERMISSIONS.usersDisableUserById);
  }

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly searchFieldControl = new FormControl('firstName', { nonNullable: true });
  protected readonly orderFieldControl = new FormControl('createdAt', { nonNullable: true });
  protected readonly direction = signal<'asc' | 'desc'>('desc');

  protected readonly users = signal<readonly User[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);

  protected readonly page = signal(1);
  protected readonly rowCount = signal(0);
  protected readonly searchText = signal('');
  protected readonly searchField = signal('firstName');
  protected readonly orderField = signal('createdAt');
  protected readonly orderDirection = signal<'asc' | 'desc'>('desc');

  protected readonly filtersOpen = signal(false);
  protected readonly actionsOpen = signal(false);
  protected readonly selected = signal<User | null>(null);
  protected readonly pendingAction = signal<PendingAction | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly confirmRunning = signal(false);

  protected readonly rows = computed<readonly UserRow[]>(() =>
    this.users().map((user) => ({
      user,
      name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
      phone: user.phone ? toPersianDigits(user.phone) : '',
      created: formatJalali(user.createdAt, 'date'),
      status: user.disabled ? 'غیرفعال' : 'فعال',
      tone: (user.disabled ? 'danger' : 'success') as BadgeTone
    }))
  );

  protected readonly hasQuery = computed(() => this.searchText().trim().length > 0);
  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && !this.forbidden() && this.users().length === 0
  );
  protected readonly canLoadMore = computed(
    () => this.users().length > 0 && this.users().length < this.rowCount() && !this.loadingMore()
  );
  protected readonly allLoaded = computed(
    () => this.users().length > 0 && this.users().length >= this.rowCount()
  );

  protected readonly searchLabel = computed(
    () => this.labelOf(this.searchFieldOptions, this.searchField()) ?? ''
  );

  protected readonly chips = computed(() => {
    const chips: { key: string; label: string }[] = [];

    if (this.hasQuery()) {
      chips.push({
        key: 'search',
        label: `${this.searchLabel()}: ${this.searchText().trim()}`
      });
    }

    if (this.orderField() !== 'createdAt' || this.orderDirection() !== 'desc') {
      const field = this.labelOf(this.orderFieldOptions, this.orderField()) ?? '';
      const direction = this.orderDirection() === 'desc' ? 'نزولی' : 'صعودی';

      chips.push({ key: 'sort', label: `${field} · ${direction}` });
    }

    return chips;
  });

  protected readonly selectedName = computed(() => {
    const user = this.selected();

    return user ? `${user.firstName} ${user.lastName}`.trim() : '';
  });

  protected readonly confirmTitle = computed(() => {
    switch (this.pendingAction()) {
      case 'delete':
        return 'حذف کاربر';
      case 'disable':
        return 'غیرفعال‌سازی کاربر';
      case 'revoke':
        return 'پایان دادن به نشست‌ها';
      default:
        return 'بازگردانی کاربر';
    }
  });

  protected readonly confirmMessage = computed(() => {
    switch (this.pendingAction()) {
      case 'delete':
        return `کاربر «${this.selectedName()}» برای همیشه حذف می‌شود. این کار بازگشت‌پذیر نیست.`;
      case 'disable':
        return `کاربر «${this.selectedName()}» دیگر نمی‌تواند وارد شود. هر زمان می‌توانید او را بازگردانید.`;
      case 'revoke':
        return `همهٔ نشست‌های «${this.selectedName()}» بسته می‌شود و باید دوباره وارد شود.`;
      default:
        return `کاربر «${this.selectedName()}» دوباره می‌تواند وارد شود.`;
    }
  });

  protected readonly confirmLabel = computed(() =>
    this.pendingAction() === 'delete' ? 'حذف کاربر' : 'تأیید'
  );

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => {
        this.searchText.set(value);
        this.reload();
      });

    this.destroyRef.onDestroy(() => this.chrome.clear(this));
  }

  ngOnInit(): void {
    this.load();
  }

  /** Claims the app bar once the create template exists. */
  ngAfterViewInit(): void {
    this.chrome.set(this, {
      backLink: null,
      pageAction: this.canCreate() ? this.createAction() ?? null : null
    });
  }

  protected reload(): void {
    this.page.set(1);
    this.load();
  }

  protected loadMore(): void {
    if (!this.canLoadMore()) {
      return;
    }

    this.page.update((page) => page + 1);
    this.load(true);
  }

  protected retry(): void {
    this.load();
  }

  protected goCreate(): void {
    void this.router.navigate(['/dashboard/users/create']);
  }

  protected goHome(): void {
    void this.router.navigate(['/dashboard/index']);
  }

  protected openFilters(): void {
    this.searchFieldControl.setValue(this.searchField());
    this.orderFieldControl.setValue(this.orderField());
    this.direction.set(this.orderDirection());
    this.filtersOpen.set(true);
  }

  protected applyFilters(): void {
    this.searchField.set(this.searchFieldControl.value);
    this.orderField.set(this.orderFieldControl.value);
    this.orderDirection.set(this.direction());

    this.filtersOpen.set(false);
    this.reload();
  }

  protected clearFilters(): void {
    this.searchFieldControl.setValue('firstName');
    this.orderFieldControl.setValue('createdAt');
    this.direction.set('desc');

    this.searchField.set('firstName');
    this.orderField.set('createdAt');
    this.orderDirection.set('desc');
    this.searchControl.setValue('', { emitEvent: false });
    this.searchText.set('');

    this.filtersOpen.set(false);
    this.reload();
  }

  protected removeChip(key: string): void {
    if (key === 'search') {
      this.searchControl.setValue('', { emitEvent: false });
      this.searchText.set('');
      this.reload();
      return;
    }

    this.orderField.set('createdAt');
    this.orderDirection.set('desc');
    this.reload();
  }

  protected onActionsClosed(): void {
    this.selected.set(null);
  }

  protected openActions(user: User): void {
    this.selected.set(user);
    this.actionsOpen.set(true);
  }

  protected closeActions(): void {
    this.actionsOpen.set(false);
    this.selected.set(null);
  }

  protected view(user: User): void {
    void this.router.navigate(['/dashboard/users/view', user.id]);
  }

  protected edit(user: User): void {
    void this.router.navigate(['/dashboard/users/edit', user.id]);
  }

  /** Disable, enable or revoke run from the row sheet; delete asks first. */
  protected startAction(action: PendingAction): void {
    const user = this.selected();

    if (!user) {
      return;
    }

    // Close the sheet before the dialog: two stacked overlays would fight over
    // focus and scroll lock. `selected` stays so the confirm can use it.
    this.actionsOpen.set(false);
    this.pendingAction.set(action);
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const user = this.selected();
    const action = this.pendingAction();

    if (!user || !action) {
      return;
    }

    this.confirmRunning.set(true);

    const request =
      action === 'delete'
        ? this.userService.removeUser(user.id)
        : action === 'disable'
          ? this.userService.disableUser(user.id)
          : action === 'enable'
            ? this.userService.enableUser(user.id)
            : this.userService.revokeUser(user.id);

    request.subscribe({
      next: (response: ApiResponse<unknown>) => {
        this.confirmRunning.set(false);

        if (response?.isSuccess === false) {
          this.snackbar.show(this.failureMessage(action), { tone: 'error' });
          return;
        }

        this.snackbar.show(this.successMessage(action), { tone: 'success' });
        this.closeActions();
        this.load(this.users().length > PAGE_SIZE);
      },
      error: (error: unknown) => {
        this.confirmRunning.set(false);
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected cancelConfirm(): void {
    this.pendingAction.set(null);
  }

  protected labelOf(options: readonly SelectOption[], value: string): string | undefined {
    return options.find((option) => option.value === value)?.label;
  }

  private load(append = false): void {
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
      this.error.set(null);
      this.forbidden.set(false);
    }

    const params = buildGridifyParams({
      filters: this.hasQuery()
        ? [{ field: this.searchField(), value: this.searchText().trim(), operator: '=*' }]
        : undefined,
      sort: [{ field: this.orderField(), direction: this.orderDirection() }],
      page: this.page(),
      pageSize: PAGE_SIZE
    });

    this.userService.getAllUsers(params).subscribe({
      next: (response: ApiResponse<PaginatedResponse<User>>) => {
        const data = response.data;
        const items = data.items ?? [];

        this.users.update((current) => (append ? [...current, ...items] : items));
        this.rowCount.set(data.rowCount ?? 0);
        this.page.set(data.page ?? this.page());
        this.loading.set(false);
        this.loadingMore.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadingMore.set(false);

        if (errorStatus(error) === 403) {
          this.forbidden.set(true);
          return;
        }

        this.error.set(toApiErrorMessage(error));

        if (!append) {
          this.users.set([]);
        }
      }
    });
  }

  private successMessage(action: PendingAction): string {
    switch (action) {
      case 'delete':
        return 'کاربر حذف شد.';
      case 'disable':
        return 'کاربر غیرفعال شد.';
      case 'enable':
        return 'کاربر بازگردانده شد.';
      default:
        return 'نشست‌های کاربر پایان یافت.';
    }
  }

  private failureMessage(action: PendingAction): string {
    switch (action) {
      case 'delete':
        return 'حذف کاربر انجام نشد.';
      case 'disable':
        return 'غیرفعال‌سازی کاربر انجام نشد.';
      case 'enable':
        return 'بازگردانی کاربر انجام نشد.';
      default:
        return 'پایان دادن به نشست‌ها انجام نشد.';
    }
  }
}
