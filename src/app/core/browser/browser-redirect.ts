import { Injectable } from '@angular/core';

/**
 * The one place the app leaves itself for the payment gateway — §28.4.
 *
 * Injected instead of calling `window.location.assign` inline, so a test can
 * assert the exact `PaymentRedirectDTO.redirectUrl` without a real navigation.
 * Shared by the public funnel (Slice 7.2) and the customer booking detail
 * (Slice 7.3) because both hand the browser to the same gateway URL.
 */
@Injectable({ providedIn: 'root' })
export class BrowserRedirect {
  go(url: string): void {
    window.location.assign(url);
  }
}
