import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../../core/permissions/permission-names';
import { GridifyFilter, buildGridifyParams } from '../../../../shared/utils/query-params';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { Amount } from '../../../../shared/ui/amount/amount';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Chip } from '../../../../shared/ui/chip/chip';
import { Dialog } from '../../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { ProviderService } from '../../provider.models';
import { ProviderServicesApi } from '../../provider-services.api';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Provider services `/provider/services` — Slice 7.4.
 *
 * The list keeps the backend's Gridify contract: a debounced `Name=*value`
 * filter, an optional `IsActive` filter and an explicit `field asc|desc` sort,
 * all built with `buildGridifyParams`. Each row shows the service name, Persian
 * duration, the advertised range through `app-amount` in the service's own
 * currency and its active state; actions live in one row sheet.
 *
 * Pagination is «بارگذاری بیشتر» with an explicit end state, and the five page
 * states (loading, empty, no-results, error, forbidden) are distinct.
 */
@Component({
  selector: 'app-service-list-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Amount,
    Badge,
    Button,
    Card,
    Chip,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Select,
    Sheet,
    Skeleton,
    TextField
  ],
  templateUrl: './service-list.html',
  styleUrl: './service-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServiceListPage implements OnInit {
  private readonly api = inject(ProviderServicesApi);
  private readonly auth = inject(AuthenticateService);
  private readonly snackbar = inject(SnackbarService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly statusControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl('createdAt desc', { nonNullable: true });

  protected readonly statusOptions: readonly SelectOption[] = [
    { value: '', label: 'همهٔ سرویس‌ها' },
    { value: 'true', label: 'فعال' },
    { value: 'false', label: 'غیرفعال' }
  ];

  protected readonly sortOptions: readonly SelectOption[] = [
    { value: 'createdAt desc', label: 'جدیدترین' },
    { value: 'createdAt asc', label: 'قدیمی‌ترین' },
    { value: 'name asc', label: 'نام (الفبا)' }
  ];

  protected readonly services = signal<readonly ProviderService[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);
  protected readonly page = signal(1);
  protected readonly rowCount = signal(0);

  protected readonly searchText = signal('');
  protected readonly status = signal('');
  protected readonly sort = signal('createdAt desc');

  protected readonly filtersOpen = signal(false);
  protected readonly actionsOpen = signal(false);
  protected readonly selected = signal<ProviderService | null>(null);
  protected readonly confirmDeactivateOpen = signal(false);
  protected readonly actionRunning = signal(false);

  protected readonly hasQuery = computed(() => this.searchText().trim().length > 0);
  protected readonly hasFilters = computed(() => this.hasQuery() || this.status() !== '');

  protected readonly chips = computed(() => {
    const chips: { key: string; label: string }[] = [];

    if (this.hasQuery()) {
      chips.push({ key: 'search', label: `نام: ${this.searchText().trim()}` });
    }

    if (this.status() !== '') {
      chips.push({ key: 'status', label: this.status() === 'true' ? 'فعال' : 'غیرفعال' });
    }

    return chips;
  });

  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && !this.forbidden() && this.services().length === 0
  );

  protected readonly canLoadMore = computed(
    () => this.services().length > 0 && this.services().length < this.rowCount()
  );

  protected readonly allLoaded = computed(
    () => this.services().length > 0 && this.services().length >= this.rowCount()
  );

  ngOnInit(): void {
    this.searchControl.valueChanges
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((value) => {
        this.searchText.set(value);
        this.reload();
      });

    this.statusControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.status.set(value));

    this.sortControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.sort.set(value));

    this.load();
  }

  protected canCreate(): boolean {
    return this.auth.hasPermission(PERMISSIONS.servicesCreateService);
  }

  protected canUpdate(): boolean {
    return this.auth.hasPermission(PERMISSIONS.servicesUpdateService);
  }

  protected canToggle(): boolean {
    return (
      this.auth.hasPermission(PERMISSIONS.servicesActivateServiceById) &&
      this.auth.hasPermission(PERMISSIONS.servicesDeactivateServiceById)
    );
  }

  protected duration(service: ProviderService): string {
    return `${toPersianDigits(service.durationMinutes)} دقیقه`;
  }

  protected range(service: ProviderService): string {
    return service.maxPrice > service.minPrice ? 'تا' : '';
  }

  protected openFilters(): void {
    this.statusControl.setValue(this.status(), { emitEvent: false });
    this.sortControl.setValue(this.sort(), { emitEvent: false });
    this.filtersOpen.set(true);
  }

  protected applyFilters(): void {
    this.status.set(this.statusControl.value);
    this.sort.set(this.sortControl.value);
    this.filtersOpen.set(false);
    this.reload();
  }

  protected clearFilters(): void {
    this.status.set('');
    this.sort.set('createdAt desc');
    this.statusControl.setValue('', { emitEvent: false });
    this.sortControl.setValue('createdAt desc', { emitEvent: false });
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

    this.status.set('');
    this.statusControl.setValue('', { emitEvent: false });
    this.reload();
  }

  protected goCreate(): void {
    void this.router.navigate(['/provider/services/create']);
  }

  protected goHome(): void {
    void this.router.navigateByUrl('/provider/services');
  }

  protected openActions(service: ProviderService): void {
    this.selected.set(service);
    this.actionsOpen.set(true);
  }

  protected closeActions(): void {
    this.actionsOpen.set(false);
    this.selected.set(null);
  }

  protected edit(): void {
    const service = this.selected();

    if (!service) {
      return;
    }

    void this.router.navigate(['/provider/services/edit', service.id]);
  }

  protected activate(): void {
    this.runToggle(true);
  }

  protected startDeactivate(): void {
    this.actionsOpen.set(false);
    this.confirmDeactivateOpen.set(true);
  }

  protected confirmDeactivate(): void {
    this.runToggle(false);
  }

  protected reload(): void {
    this.page.set(1);
    this.load();
  }

  protected loadMore(): void {
    this.page.update((page) => page + 1);
    this.load(true);
  }

  private runToggle(activate: boolean): void {
    const service = this.selected();

    if (!service || this.actionRunning()) {
      return;
    }

    this.actionRunning.set(true);

    const request = activate ? this.api.activate(service.id) : this.api.deactivate(service.id);

    request.subscribe({
      next: () => {
        this.actionRunning.set(false);
        this.confirmDeactivateOpen.set(false);
        this.closeActions();
        this.snackbar.show(activate ? 'سرویس فعال شد.' : 'سرویس غیرفعال شد.', {
          tone: 'success'
        });
        this.load();
      },
      error: (error: unknown) => {
        this.actionRunning.set(false);
        this.confirmDeactivateOpen.set(false);
        this.closeActions();
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected load(append = false): void {
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
      this.error.set(null);
      this.forbidden.set(false);
    }

    const filters: GridifyFilter[] = [];

    if (this.hasQuery()) {
      filters.push({ field: 'Name', value: this.searchText().trim(), operator: '=*' });
    }

    if (this.status() !== '') {
      filters.push({ field: 'IsActive', value: this.status(), operator: '=' });
    }

    const [sortField, sortDirection] = this.sort().split(' ');

    const params = buildGridifyParams({
      filters,
      sort: [{ field: sortField, direction: sortDirection === 'desc' ? 'desc' : 'asc' }],
      page: this.page(),
      pageSize: PAGE_SIZE
    });

    this.api.getAll(params).subscribe({
      next: (result) => {
        this.services.update((current) => (append ? [...current, ...result.items] : result.items));
        this.rowCount.set(result.rowCount);
        this.page.set(result.page);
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
          this.services.set([]);
        }
      }
    });
  }
}
