/**
 * Product identity — design system §18.1, plan §24.6b / ADR-17.
 *
 * The one source of the displayed brand. A feature template never writes the
 * literal name; the browser title, the app-bar brand and the account sheet all
 * read it from here (§32.3 #16).
 */
export const APP_IDENTITY = {
  displayName: 'کاربن',
  documentTitleSuffix: 'کاربن',
  supportLabel: 'پشتیبانی کاربن'
} as const;
