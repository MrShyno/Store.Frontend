import { HttpContextToken } from '@angular/common/http';

/**
 * Marks a request whose failure is a normal state, so the global toast
 * interceptor stays silent — plan §25.4a (the provider probe answers `404` for
 * a customer-only account, which must not raise a toast or an error banner).
 */
export const SILENT_HTTP_ERRORS = new HttpContextToken<boolean>(() => false);
