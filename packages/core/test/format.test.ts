import { describe, expect, it } from 'vitest';
import { formatPhoneNumber } from '../src/index';

describe('formatPhoneNumber', () => {
  it.each([
    ['E164', '+919876543210'],
    ['INTERNATIONAL', '+91 98765 43210'],
    ['NATIONAL', '098765 43210'],
    ['RFC3966', 'tel:+919876543210'],
  ] as const)('formats as %s', (format, expected) => {
    expect(formatPhoneNumber('+919876543210', { format })).toBe(expected);
  });

  it.each([
    ['E164', '+12025550123'],
    ['INTERNATIONAL', '+1 202 555 0123 ext. 42'],
    ['NATIONAL', '(202) 555-0123 ext. 42'],
    ['RFC3966', 'tel:+12025550123;ext=42'],
  ] as const)('formats an extension as %s', (format, expected) => {
    expect(formatPhoneNumber('+12025550123 x42', { format })).toBe(expected);
  });

  it('defaults to INTERNATIONAL', () => {
    expect(formatPhoneNumber('+442079460958')).toBe('+44 20 7946 0958');
  });

  it('reads national input with a default country', () => {
    expect(
      formatPhoneNumber('2025550123', { defaultCountry: 'US', format: 'E164' }),
    ).toBe('+12025550123');
  });

  it.each(['', 'hello', '2025550123', '+9991234567'])(
    'returns undefined for %j',
    (input) => {
      expect(formatPhoneNumber(input)).toBeUndefined();
    },
  );
});
