/** Converts Arabic, Persian and full-width digits and plus signs to ASCII. */
export function toAscii(text: string): string {
  return text
    .replace(/[\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, (digit) =>
      String(digit.charCodeAt(0) & 0xf),
    )
    .replace(/\uFF0B/g, '+');
}

/** Keeps the digits, and a plus sign if it comes before all digits. */
export function toDialable(text: string): string {
  const digits = text.replace(/\D/g, '');
  return /^[^\d]*\+/.test(text) ? `+${digits}` : digits;
}

/** Index just after the nth dialable character. */
export function indexAfterDialable(text: string, count: number): number {
  if (count <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < text.length; index++) {
    if (/[\d+]/.test(text.charAt(index)) && ++seen === count) return index + 1;
  }
  return text.length;
}
