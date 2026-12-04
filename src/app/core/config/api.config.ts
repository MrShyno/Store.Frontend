import { environment } from '../../../environments/environment';

/**
 * Single source of API configuration.
 *
 * `environment.apiOrigin` + `environment.apiPrefix` are the only inputs; the
 * environment file is swapped per build through `fileReplacements`
 * (`angular.json`), so no other file may read `environment.apiUrl` or hardcode
 * an origin.
 */
function trimTrailingSlashes(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function normalizePrefix(value: string): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return '';
  }

  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

const apiOrigin = trimTrailingSlashes(environment.apiOrigin);
const apiPrefix = normalizePrefix(environment.apiPrefix);

export const API_CONFIG = {
  /** Host only, e.g. `https://localhost:7071`; used by the SignalR hub and health UI. */
  get baseUrl(): string {
    return apiOrigin;
  },

  /** Origin + API prefix, e.g. `https://localhost:7071/api/v1`. */
  get apiUrl(): string {
    return `${apiOrigin}${apiPrefix}`;
  },

  version: 'v1',
  timeout: 30_000
};

/**
 * Fails loudly when a build has no API origin (the production placeholder is
 * intentionally empty until Q-P1-3 is answered) instead of issuing relative or
 * `https://server.com` requests that appear to work.
 */
export function assertApiConfigured(): void {
  if (!apiOrigin) {
    throw new Error(
      'API origin is not configured for this build. Set environment.apiOrigin ' +
        'in src/environments/environment.production.ts (Q-P1-3).'
    );
  }
}
