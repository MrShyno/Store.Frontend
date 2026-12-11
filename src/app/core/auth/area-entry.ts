/**
 * Post-login navigation and return-URL validation — plan §25.4b, §28.5.
 *
 * `returnUrl` is a navigation hint, never an authorization input: it must be an
 * internal path under one of the app's areas. Anything else (protocol-relative
 * URLs, a scheme, `javascript:`, a non-allowlisted path, control characters)
 * is discarded and the stable default is used instead.
 */

import { CUSTOMER_HOME_PATH } from './area-paths';

export const SAFE_RETURN_PREFIXES = ['/customer', '/provider', '/dashboard', '/p'] as const;

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

function isAllowedPath(path: string): boolean {
  return SAFE_RETURN_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

/** The internal return URL, or `null` when it cannot be trusted. */
export function sanitizeReturnUrl(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const url = value.trim();

  if (!url.startsWith('/') || url.startsWith('//')) {
    return null;
  }

  if (url.includes('\\') || CONTROL_CHARS_RE.test(url) || SCHEME_RE.test(url)) {
    return null;
  }

  const path = url.split(/[?#]/)[0];

  // A traversal segment would leave the allowlisted area after resolution.
  if (path.includes('/../') || path.includes('/./')) {
    return null;
  }

  return isAllowedPath(path) ? url : null;
}

/**
 * Where a signed-in user lands: the validated `returnUrl`, otherwise the
 * customer area. A provider lands in the customer area too — the provider area
 * is one tap away and the default must not depend on the probe (§25.4b).
 */
export function postLoginPath(returnUrl?: string | null): string {
  return sanitizeReturnUrl(returnUrl) ?? CUSTOMER_HOME_PATH;
}
