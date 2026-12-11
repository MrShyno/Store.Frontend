/**
 * Digit conversion — design system §16.1, plan §24.6c.
 *
 * Three forms are accepted everywhere: Persian (۰-۹), Arabic-Indic (٠-٩) and
 * Latin (0-9). Conversion is character-level only: separators (`٬ , . - / :`),
 * signs, letters, whitespace and emoji are preserved untouched.
 *
 * The display pipeline calls `toPersianDigits`; the submission boundary calls
 * `normalizeDigits`. Nothing in a template may do a character replace itself.
 */

const PERSIAN_ZERO = 0x06f0; // ۰
const ARABIC_INDIC_ZERO = 0x0660; // ٠
const LATIN_ZERO = 0x30; // 0

const PERSIAN_DIGIT_RE = /[0-9\u0660-\u0669\u06f0-\u06f9]/g;

/** The numeric value of a digit character, or `null` for any other character. */
function digitValue(code: number): number | null {
  if (code >= LATIN_ZERO && code <= LATIN_ZERO + 9) {
    return code - LATIN_ZERO;
  }

  if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
    return code - ARABIC_INDIC_ZERO;
  }

  if (code >= PERSIAN_ZERO && code <= PERSIAN_ZERO + 9) {
    return code - PERSIAN_ZERO;
  }

  return null;
}

function convert(value: string | number, targetZero: number): string {
  return String(value).replace(PERSIAN_DIGIT_RE, (character) => {
    const digit = digitValue(character.charCodeAt(0));

    return digit === null ? character : String.fromCharCode(targetZero + digit);
  });
}

/** Persian ۰-۹ (U+06F0–U+06F9) and Arabic-Indic ٠-٩ (U+0660–U+0669) and 0-9 → ۰-۹. */
export function toPersianDigits(value: string | number): string {
  return convert(value, PERSIAN_ZERO);
}

/** Persian ۰-۹, Arabic-Indic ٠-٩ and Latin 0-9 → 0-9. */
export function toLatinDigits(value: string | number): string {
  return convert(value, LATIN_ZERO);
}

/**
 * The submission boundary: what a form control holds is converted to Latin
 * digits before validation and before any numeric payload is built. It is the
 * same conversion as `toLatinDigits`; the distinct name marks the boundary so
 * the two uses cannot be confused in review.
 */
export function normalizeDigits(input: string): string {
  return toLatinDigits(input);
}

/** True when the string contains no digit in any of the three forms. */
export function hasNoDigits(value: string): boolean {
  return !/[0-9\u0660-\u0669\u06f0-\u06f9]/.test(value);
}
