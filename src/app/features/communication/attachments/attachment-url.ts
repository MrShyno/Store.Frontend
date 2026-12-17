/**
 * Object URL helpers — Slice 7.7.
 *
 * Every `URL.createObjectURL` must have a matching `revokeObjectURL`. The
 * helpers stay tolerant of environments without the API (older jsdom, tests)
 * so a missing implementation degrades to the component's failure state
 * instead of throwing.
 */

export function createObjectUrl(source: Blob): string | null {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }

  return URL.createObjectURL(source);
}

export function revokeObjectUrl(url: string | null): void {
  if (!url) {
    return;
  }

  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}
