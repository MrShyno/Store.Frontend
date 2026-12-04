import { TestBed } from '@angular/core/testing';
import { ToastrService } from 'ngx-toastr';
import { vi } from 'vitest';

import { ToastService } from './toast.service';

describe('ToastService', () => {
  const toastr = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  };

  let service: ToastService;

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [{ provide: ToastrService, useValue: toastr }]
    });

    service = TestBed.inject(ToastService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('applies Persian default titles', () => {
    service.success('انجام شد');
    expect(toastr.success).toHaveBeenCalledWith(
      'انجام شد',
      'موفقیت',
      expect.objectContaining({ timeOut: 3000 })
    );

    service.error('خطا رخ داد');
    expect(toastr.error).toHaveBeenCalledWith(
      'خطا رخ داد',
      'خطا',
      expect.objectContaining({ timeOut: 5000 })
    );

    service.warning('هشدار');
    expect(toastr.warning).toHaveBeenCalledWith(
      'هشدار',
      'هشدار',
      expect.any(Object)
    );

    service.info('توجه');
    expect(toastr.info).toHaveBeenCalledWith(
      'توجه',
      'توجه',
      expect.any(Object)
    );
  });

  it('shows backend messages from an API error response', () => {
    service.showHttpError({ error: { message: 'کاربر یافت نشد' } });

    expect(toastr.error).toHaveBeenCalledWith(
      'کاربر یافت نشد',
      'خطا',
      expect.any(Object)
    );
  });
});
