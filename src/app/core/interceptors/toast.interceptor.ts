import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { inject } from '@angular/core';
import { ToastService } from '../services/toast.service';
import { toApiErrorMessage } from '../api/api-error';
import { SILENT_HTTP_ERRORS } from '../api/http-context';

export const toastInterceptor: HttpInterceptorFn = (req, next) => {
  const toastService = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // A failure the caller treats as a normal state (the provider probe's
      // 404, §25.4a) carries the token and must not toast.
      if (error.status !== 401 && !req.context.get(SILENT_HTTP_ERRORS)) {
        // The backend answers in English; `toApiErrorMessage` maps known
        // messages and falls back to Persian by status (design system §16.7).
        const message = toApiErrorMessage(error);

        switch (error.status) {
          case 400:
            toastService.error(message, 'خطای اعتبارسنجی');
            break;
          case 403:
            toastService.error('شما دسترسی لازم را ندارید', 'دسترسی غیرمجاز');
            break;
          case 404:
            toastService.warning('اطلاعات مورد نظر یافت نشد');
            break;
          case 500:
            toastService.error('خطای سرور رخ داده است', 'خطای سیستم');
            break;
          default:
            toastService.error(message);
        }
      }

      return throwError(() => error);
    })
  );
};
