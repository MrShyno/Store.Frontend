import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpContext,
  HttpInterceptorFn,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';

import { toastInterceptor } from './toast.interceptor';
import { SILENT_HTTP_ERRORS } from '../api/http-context';
import { ToastService } from '../services/toast.service';

describe('toastInterceptor', () => {
  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => toastInterceptor(req, next));

  it('should be created', () => {
    TestBed.configureTestingModule({});

    expect(interceptor).toBeTruthy();
  });
});

describe('toastInterceptor behaviour', () => {
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };

  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([toastInterceptor])),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toast }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('maps a known English backend message to Persian', () => {
    http.get('/login').subscribe({ error: () => undefined });

    httpMock.expectOne('/login').flush(
      { message: 'Login successful' },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(toast.error).toHaveBeenCalledWith('ورود با موفقیت انجام شد.', 'خطای اعتبارسنجی');
  });

  it('never renders a raw English message', () => {
    http.get('/x').subscribe({ error: () => undefined });

    httpMock.expectOne('/x').flush(
      { message: 'Something unexpected happened' },
      { status: 409, statusText: 'Conflict' }
    );

    const [message] = toast.error.mock.calls[0] as [string];

    expect(message).toBe('این مورد تغییر کرده است.');
    expect(message).not.toContain('Something');
  });

  it('warns on a 404 by default', () => {
    http.get('/missing').subscribe({ error: () => undefined });

    httpMock.expectOne('/missing').flush({}, { status: 404, statusText: 'Not Found' });

    expect(toast.warning).toHaveBeenCalledWith('اطلاعات مورد نظر یافت نشد');
  });

  it('stays silent when the caller marks the failure as an expected state', () => {
    http
      .get('/provider-profile', {
        context: new HttpContext().set(SILENT_HTTP_ERRORS, true)
      })
      .subscribe({ error: () => undefined });

    httpMock.expectOne('/provider-profile').flush(
      { message: 'Service provider profile not found.' },
      { status: 404, statusText: 'Not Found' }
    );

    expect(toast.warning).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
