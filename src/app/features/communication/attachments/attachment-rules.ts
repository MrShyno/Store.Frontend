import { toPersianDigits } from '../../../shared/i18n/digits';

/**
 * Client-side attachment pre-checks — Slice 7.7, plan §32.4.
 *
 * These mirror the backend limits (`MessageAttachmentSettings`: 4 files per
 * message, 5 MiB per file; `ImageAttachmentValidator`: JPEG/PNG/WebP by magic
 * bytes) as **UX hints only**. The server remains authoritative and rejects
 * mismatches itself.
 */

export const MAX_ATTACHMENTS_PER_MESSAGE = 4;
export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type AllowedAttachmentType = (typeof ALLOWED_ATTACHMENT_TYPES)[number];

export type AttachmentValidationError = 'too-many' | 'too-large' | 'invalid-type' | 'empty';

export interface AttachmentSelectionResult {
  /** Files accepted for adding; empty when any check failed. */
  readonly accepted: readonly File[];
  readonly error: AttachmentValidationError | null;
}

function isAllowedType(type: string): type is AllowedAttachmentType {
  return (ALLOWED_ATTACHMENT_TYPES as readonly string[]).includes(type);
}

/**
 * Validates a new file selection against the already-selected count. One
 * violation rejects the whole new batch so the count never silently drifts;
 * the files the user already chose stay untouched.
 */
export function validateAttachmentSelection(
  existingCount: number,
  files: readonly File[]
): AttachmentSelectionResult {
  if (files.length === 0) {
    return { accepted: [], error: null };
  }

  if (existingCount + files.length > MAX_ATTACHMENTS_PER_MESSAGE) {
    return { accepted: [], error: 'too-many' };
  }

  for (const file of files) {
    if (!isAllowedType(file.type)) {
      return { accepted: [], error: 'invalid-type' };
    }

    if (file.size <= 0) {
      return { accepted: [], error: 'empty' };
    }

    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      return { accepted: [], error: 'too-large' };
    }
  }

  return { accepted: [...files], error: null };
}

/** Persian inline message for a failed pre-check. */
export function attachmentErrorMessage(error: AttachmentValidationError): string {
  switch (error) {
    case 'too-many':
      return 'حداکثر ۴ تصویر در هر پیام می‌توانید بفرستید.';
    case 'too-large':
      return 'حجم هر تصویر نباید بیشتر از ۵ مگابایت باشد.';
    case 'invalid-type':
      return 'فقط تصویر JPEG، PNG یا WebP پشتیبانی می‌شود.';
    case 'empty':
      return 'تصویر انتخاب‌شده خالی است.';
  }
}

/** Small Persian size label, e.g. «۳۲۰ کیلوبایت» or «۱٫۲ مگابایت». */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${toPersianDigits(Math.max(0, bytes))} بایت`;
  }

  if (bytes < 1024 * 1024) {
    return `${toPersianDigits(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
  }

  const megabytes = (bytes / (1024 * 1024)).toFixed(1).replace('.', '٫');

  return `${toPersianDigits(megabytes)} مگابایت`;
}
