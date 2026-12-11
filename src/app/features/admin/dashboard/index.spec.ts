import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { Index, formatHealthDuration, statusView } from './index';
import { HealthCheck, HealthCheckService } from './health-check.service';

const check = (overrides: Partial<HealthCheck> = {}): HealthCheck => ({
  id: 1,
  status: 'Healthy',
  onStateFrom: '2025-01-05T10:00:00Z',
  lastExecuted: '2025-01-05T10:00:00Z',
  uri: '',
  name: 'sql-server',
  discoveryService: null,
  entries: [
    {
      id: 1,
      name: 'sql-server',
      status: 'Healthy',
      description: null,
      duration: '00:00:00.0123000',
      tags: []
    }
  ],
  history: [],
  ...overrides
});

describe('Admin health dashboard', () => {
  let fixture: ComponentFixture<Index>;
  let service: { getHealthChecks: ReturnType<typeof vi.fn> };

  async function setup(response = of([check()])): Promise<void> {
    service = { getHealthChecks: vi.fn(() => response) };

    await TestBed.configureTestingModule({
      imports: [Index],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: HealthCheckService, useValue: service }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Index);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  it('renders one card per reported check with a Persian status and Jalali time', async () => {
    await setup();

    expect(service.getHealthChecks).toHaveBeenCalledTimes(1);
    expect(text()).toContain('وضعیت کلی سامانه');
    expect(text()).toContain('پایگاه داده');
    expect(text()).toContain('سالم');
    expect(text()).toMatch(/[۰-۹]{4}/);
    expect(text()).not.toContain('2025');
  });

  it('renders only reported values — no invented counters or metrics', async () => {
    await setup();

    expect(text()).toContain('۱۲ میلی‌ثانیه');
    expect(text()).not.toContain('درخواست');
    expect(text()).not.toContain('کاربر');
  });

  it('marks the overall status unhealthy when any check reports it', async () => {
    await setup(of([check(), check({ id: 2, status: 'Unhealthy', entries: [] })]));

    expect(text()).toContain('ناسالم');
    expect(text()).not.toContain('وضعیت کلی سامانهسالم');
  });

  it('renders the empty state when the endpoint reports no checks', async () => {
    await setup(of([]));

    expect(text()).toContain('وضعیت سلامتی گزارش نشده است.');
  });

  it('renders the error state with retry', async () => {
    await setup(
      throwError(() => new HttpErrorResponse({ status: 500, error: { isSuccess: false } }))
    );

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    service.getHealthChecks.mockReturnValue(of([check()]));
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(service.getHealthChecks).toHaveBeenCalledTimes(2);
    expect(text()).toContain('پایگاه داده');
  });

  it('maps statuses to Persian labels and tones, keeping unknown values honest', () => {
    expect(statusView('Healthy')).toEqual({ label: 'سالم', tone: 'success' });
    expect(statusView('Degraded').label).toBe('هشدار');
    expect(statusView('Unhealthy').tone).toBe('danger');
    expect(statusView('SomethingElse').label).toBe('نامشخص');
  });

  it('formats the reported duration and drops an unparseable one', () => {
    expect(formatHealthDuration('00:00:00.5000000')).toBe('۵۰۰ میلی‌ثانیه');
    expect(formatHealthDuration('00:00:02.0000000')).toBe('۲۰۰۰ میلی‌ثانیه');
    expect(formatHealthDuration(null)).toBe('');
    expect(formatHealthDuration('n/a')).toBe('');
  });
});
