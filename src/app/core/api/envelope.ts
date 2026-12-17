import { ApiResponse } from './api-response';

/**
 * `ResultDTO<T>` unwrapping — plan §24.6d, §28.3.
 *
 * The envelope's `status` is a string enum (`JsonStringEnumConverter`). A
 * failed envelope can still arrive with HTTP 200, so it is mapped to the same
 * status number an `HttpErrorResponse` would carry; `errorStatus()` and
 * `toApiErrorMessage()` then treat both kinds of failure the same way.
 */
const ENVELOPE_STATUS_CODES: Readonly<Record<string, number>> = {
  NotFound: 404,
  ValidationError: 400,
  Conflict: 409,
  Unauthorized: 401,
  Forbidden: 403,
  Error: 500
};

/**
 * A failed `ResultDTO` that still arrived with HTTP 200. It carries the mapped
 * status so no screen shows the envelope's English `message`.
 */
export class ApiEnvelopeError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiEnvelopeError';
  }
}

/**
 * Unwraps `ApiResponse<T>` once. A non-success envelope or a missing payload
 * throws, so no component has to re-check `isSuccess`.
 */
export function unwrapResponse<T>(response: ApiResponse<T> | null | undefined): T {
  if (!response || response.isSuccess !== true) {
    const status = ENVELOPE_STATUS_CODES[response?.status ?? ''] ?? 500;

    throw new ApiEnvelopeError(status, response?.message ?? '');
  }

  if (response.data === null || response.data === undefined) {
    throw new ApiEnvelopeError(500, response.message ?? '');
  }

  return response.data;
}
