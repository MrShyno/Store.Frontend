import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { UserList } from './user-list';
import { UserService } from '../user.service';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { AdminPageChrome } from '../../../../layouts/admin-layout/admin-page-chrome';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';

const user = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  firstName: 'سارا',
  lastName: 'کاظمی',
  phone: '09121234567',
  email: 'sara@example.org',
  disabled: false,
  nationalCode: '0012345678',
  createdAt: '2025-01-05T10:00:00Z',
  ...overrides
});

function page(items: unknown[], rowCount = items.length, pageNumber = 1) {
  return of({
    isSuccess: true,
    data: { items, page: pageNumber, pageSize: 10, rowCount, totalPages: 1 }
  });
}

describe('UserList (mobile)', () => {
  let fixture: ComponentFixture<UserList>;
  let component: UserList;
  let service: {
    getAllUsers: ReturnType<typeof vi.fn>;
    removeUser: ReturnType<typeof vi.fn>;
    disableUser: ReturnType<typeof vi.fn>;
    enableUser: ReturnType<typeof vi.fn>;
    revokeUser: ReturnType<typeof vi.fn>;
  };
  let allowed: Set<string>;

  async function setup(response = page([user()])): Promise<void> {
    allowed = new Set([
      'usersGetAllUsers',
      'usersGetUserById',
      'usersUpdateUser',
      'usersCreateUser',
      'usersRemoveUser',
      'usersDisableUserById'
    ]);

    service = {
      getAllUsers: vi.fn(() => response),
      removeUser: vi.fn(() => of({ isSuccess: true })),
      disableUser: vi.fn(() => of({ isSuccess: true })),
      enableUser: vi.fn(() => of({ isSuccess: true })),
      revokeUser: vi.fn(() => of({ isSuccess: true }))
    };

    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UserService, useValue: service },
        { provide: AuthenticateService, useValue: { hasPermission: (p: string) => allowed.has(p) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function firstRow(): HTMLElement {
    return fixture.nativeElement.querySelector('.app-list-item__row');
  }

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('requests the first page with the unchanged Gridify parameters', async () => {
    await setup();

    expect(service.getAllUsers).toHaveBeenCalledWith({
      orderBy: 'createdAt desc',
      page: 1,
      pageSize: 10
    });
  });

  it('renders name, Persian phone and a Jalali date with a status badge', async () => {
    await setup();

    const row = firstRow();

    expect(row.textContent).toContain('سارا کاظمی');
    expect(row.textContent).toContain('۰۹۱۲۱۲۳۴۵۶۷');
    expect(row.textContent).toContain('فعال');
    expect(text()).toMatch(/[۰-۹]{4}/);
    expect(text()).not.toContain('2025');
  });

  it('shows a skeleton while the first page is loading', async () => {
    service = {
      getAllUsers: vi.fn(() => new Subject()),
      removeUser: vi.fn(),
      disableUser: vi.fn(),
      enableUser: vi.fn(),
      revokeUser: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UserService, useValue: service },
        { provide: AuthenticateService, useValue: { hasPermission: () => true } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-skeleton')).toBeTruthy();
  });

  it('debounces the search and sends the Gridify filter', async () => {
    await setup();

    component['searchControl'].setValue('سارا');

    await new Promise((resolve) => setTimeout(resolve, 380));

    expect(service.getAllUsers).toHaveBeenLastCalledWith({
      filter: 'firstName=*سارا',
      orderBy: 'createdAt desc',
      page: 1,
      pageSize: 10
    });
  });

  it('applies sort from the filter sheet and shows a removable chip', async () => {
    await setup();

    component['openFilters']();
    fixture.detectChanges();

    component['orderFieldControl'].setValue('firstName');
    component['direction'].set('asc');
    fixture.detectChanges();

    const apply = Array.from(
      fixture.nativeElement.querySelectorAll('app-button button')
    ).find((button) => (button as HTMLElement).textContent?.includes('اعمال')) as HTMLElement;

    apply.click();
    fixture.detectChanges();

    expect(service.getAllUsers).toHaveBeenLastCalledWith({
      orderBy: 'firstName asc',
      page: 1,
      pageSize: 10
    });

    const chip = fixture.nativeElement.querySelector('app-chip');

    expect(chip.textContent).toContain('نام');
    expect(chip.textContent).toContain('صعودی');
  });

  it('loads the next page and appends it, then reports the end state', async () => {
    await setup(page([user({ id: 1 }), user({ id: 2 })], 3));

    service.getAllUsers.mockImplementation((params: { page: number }) =>
      params.page === 2 ? page([user({ id: 3 })], 3, 2) : page([], 3)
    );

    component['loadMore']();
    fixture.detectChanges();

    expect(service.getAllUsers).toHaveBeenLastCalledWith({
      orderBy: 'createdAt desc',
      page: 2,
      pageSize: 10
    });

    expect(fixture.nativeElement.querySelectorAll('.app-list-item__row').length).toBe(3);
    expect(text()).toContain('همهٔ موارد نمایش داده شد');
  });

  it('shows the explicit end state when every row is loaded', async () => {
    await setup(page([user()], 1));

    expect(text()).toContain('همهٔ موارد نمایش داده شد');
    expect(text()).not.toContain('بارگذاری بیشتر');
  });

  it('shows the first-use empty state with a create action', async () => {
    await setup(page([], 0));

    expect(fixture.nativeElement.querySelector('app-empty-state')).toBeTruthy();
    expect(text()).toContain('هنوز کاربری ثبت نشده است.');
  });

  it('shows the no-results empty state once a search is applied', async () => {
    await setup(page([], 0));

    component['searchControl'].setValue('ناموجود');
    await new Promise((resolve) => setTimeout(resolve, 380));
    fixture.detectChanges();

    expect(text()).toContain('کاربری با این مشخصات پیدا نشد.');
  });

  it('shows the error state with retry and refetches', async () => {
    await setup();

    service.getAllUsers.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    component['reload']();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    const retry = fixture.nativeElement.querySelector('app-error-state button') as HTMLElement;

    service.getAllUsers.mockReturnValue(page([user()]));
    retry.click();
    fixture.detectChanges();

    expect(firstRow()).toBeTruthy();
  });

  it('shows the forbidden state on 403 and never an English message', async () => {
    await setup();

    service.getAllUsers.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));

    component['reload']();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-forbidden-state')).toBeTruthy();
    expect(text()).not.toContain('Forbidden');
  });

  it('opens the row action sheet with only the permitted actions', async () => {
    await setup();

    allowed = new Set(['usersGetUserById']);
    firstRow().click();
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('app-sheet .app-list-item__row');

    expect(rows.length).toBeGreaterThan(0);
    expect(text()).toContain('مشاهده');
    expect(text()).not.toContain('حذف');
    expect(text()).not.toContain('ویرایش');
  });

  it('confirms a delete in the dialog, refetches and reports success', async () => {
    await setup();

    const snackbar = TestBed.inject(SnackbarService);
    const show = vi.spyOn(snackbar, 'show');

    firstRow().click();
    fixture.detectChanges();

    const deleteRow = Array.from(
      fixture.nativeElement.querySelectorAll('app-sheet .app-list-item__row')
    ).find((row) => (row as HTMLElement).textContent?.includes('حذف')) as HTMLElement;

    deleteRow.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('app-dialog');
    const confirm = dialog.querySelector('.app-dialog__confirm button') as HTMLElement;

    confirm.click();
    fixture.detectChanges();

    expect(service.removeUser).toHaveBeenCalledWith(1);
    expect(service.getAllUsers).toHaveBeenCalledTimes(2);
    expect(show).toHaveBeenCalledWith('کاربر حذف شد.', { tone: 'success' });
  });

  it('disables a user from the row sheet without a delete call', async () => {
    await setup();

    firstRow().click();
    fixture.detectChanges();

    const disable = Array.from(
      fixture.nativeElement.querySelectorAll('app-sheet .app-list-item__row')
    ).find((row) => (row as HTMLElement).textContent?.includes('غیرفعال‌سازی')) as HTMLElement;

    disable.click();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.app-dialog__confirm button') as HTMLElement).click();
    fixture.detectChanges();

    expect(service.disableUser).toHaveBeenCalledWith(1);
    expect(service.removeUser).not.toHaveBeenCalled();
  });

  it('navigates to create, view and edit on their existing URLs', async () => {
    await setup();

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component['goCreate']();
    expect(navigate).toHaveBeenCalledWith(['/dashboard/users/create']);

    firstRow().click();
    fixture.detectChanges();

    const view = Array.from(
      fixture.nativeElement.querySelectorAll('app-sheet .app-list-item__row')
    ).find((row) => (row as HTMLElement).textContent?.includes('مشاهده')) as HTMLElement;

    view.click();
    expect(navigate).toHaveBeenCalledWith(['/dashboard/users/view', 1]);
  });

  it('registers a create action in the app bar only with usersCreateUser', async () => {
    await setup();

    const chrome = TestBed.inject(AdminPageChrome);

    expect(chrome.pageAction()).not.toBeNull();
    expect(chrome.backLink()).toBeNull();
  });

  it('does not offer a create action without usersCreateUser', async () => {
    allowed = new Set(['usersGetAllUsers']);

    service = { getAllUsers: vi.fn(() => page([user()])), removeUser: vi.fn(), disableUser: vi.fn(), enableUser: vi.fn(), revokeUser: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UserService, useValue: service },
        { provide: AuthenticateService, useValue: { hasPermission: (p: string) => allowed.has(p) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    expect(TestBed.inject(AdminPageChrome).pageAction()).toBeNull();
  });
});
