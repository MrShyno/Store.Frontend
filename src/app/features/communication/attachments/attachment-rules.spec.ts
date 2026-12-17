import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_ATTACHMENT_SIZE_BYTES,
  attachmentErrorMessage,
  formatFileSize,
  validateAttachmentSelection
} from './attachment-rules';

function png(name = 'photo.png', size?: number): File {
  const file = new File(['png'], name, { type: 'image/png' });

  if (size !== undefined) {
    Object.defineProperty(file, 'size', { value: size });
  }

  return file;
}

describe('attachment rules', () => {
  it('mirrors the backend limits as constants', () => {
    expect(MAX_ATTACHMENTS_PER_MESSAGE).toBe(4);
    expect(MAX_ATTACHMENT_SIZE_BYTES).toBe(5 * 1024 * 1024);
    expect(ALLOWED_ATTACHMENT_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });

  it('accepts valid files up to the per-message limit', () => {
    const result = validateAttachmentSelection(0, [
      png('a.png'),
      new File(['jpg'], 'b.jpg', { type: 'image/jpeg' }),
      new File(['webp'], 'c.webp', { type: 'image/webp' }),
      png('d.png')
    ]);

    expect(result.error).toBeNull();
    expect(result.accepted).toHaveLength(4);

    const oneMore = validateAttachmentSelection(3, [png('e.png')]);

    expect(oneMore.error).toBeNull();
    expect(oneMore.accepted).toHaveLength(1);
  });

  it('rejects a selection that would exceed four files', () => {
    const result = validateAttachmentSelection(2, [png('a.png'), png('b.png'), png('c.png')]);

    expect(result.error).toBe('too-many');
    expect(result.accepted).toEqual([]);
    expect(attachmentErrorMessage('too-many')).toBe('حداکثر ۴ تصویر در هر پیام می‌توانید بفرستید.');
  });

  it('rejects a file larger than 5 MiB', () => {
    const result = validateAttachmentSelection(0, [png('big.png', MAX_ATTACHMENT_SIZE_BYTES + 1)]);

    expect(result.error).toBe('too-large');
    expect(result.accepted).toEqual([]);
    expect(attachmentErrorMessage('too-large')).toBe(
      'حجم هر تصویر نباید بیشتر از ۵ مگابایت باشد.'
    );
  });

  it('rejects a type other than JPEG, PNG or WebP', () => {
    const result = validateAttachmentSelection(0, [
      new File(['gif'], 'anim.gif', { type: 'image/gif' })
    ]);

    expect(result.error).toBe('invalid-type');
    expect(result.accepted).toEqual([]);
    expect(attachmentErrorMessage('invalid-type')).toBe(
      'فقط تصویر JPEG، PNG یا WebP پشتیبانی می‌شود.'
    );
  });

  it('rejects an empty file', () => {
    const result = validateAttachmentSelection(0, [new File([], 'empty.png', { type: 'image/png' })]);

    expect(result.error).toBe('empty');
    expect(attachmentErrorMessage('empty')).toBe('تصویر انتخاب‌شده خالی است.');
  });

  it('formats a file size with Persian digits', () => {
    expect(formatFileSize(500)).toBe('۵۰۰ بایت');
    expect(formatFileSize(320 * 1024)).toBe('۳۲۰ کیلوبایت');

    const megabytes = formatFileSize(1.5 * 1024 * 1024);

    expect(megabytes).toContain('مگابایت');
    expect(megabytes).not.toMatch(/[0-9]/);
  });
});
