import { describe, expect, it } from 'vitest';
import {
  type CountryCode,
  type ParsePhoneNumberOptions,
  parsePhoneNumber,
  type PhoneNumber,
} from '../src/index';

function parseOk(input: string, options?: ParsePhoneNumberOptions): PhoneNumber {
  const result = parsePhoneNumber(input, options);
  if (!result.ok) throw new Error(`${input}: ${result.error.code}`);
  return result.phoneNumber;
}

function parseErrorCode(input: string, options?: ParsePhoneNumberOptions) {
  const result = parsePhoneNumber(input, options);
  return result.ok ? undefined : result.error.code;
}

describe('parsePhoneNumber', () => {
  it('returns every field for an international number', () => {
    expect(parsePhoneNumber('+919876543210')).toEqual({
      ok: true,
      phoneNumber: {
        e164: '+919876543210',
        country: 'IN',
        dialCode: '91',
        nationalNumber: '9876543210',
        extension: undefined,
        isPossible: true,
        isValid: true,
      },
    });
  });

  it.each([
    ['9876543210', 'IN', '+919876543210'],
    ['098765 43210', 'IN', '+919876543210'],
    ['(202) 555-0123', 'US', '+12025550123'],
    ['020 7946 0958', 'GB', '+442079460958'],
    ['011 44 20 7946 0958', 'US', '+442079460958'],
    ['06 698 12345', 'IT', '+390669812345'],
  ] as const)('reads %s with default country %s', (input, defaultCountry, e164) => {
    expect(parseOk(input, { defaultCountry }).e164).toBe(e164);
  });

  it('uses the calling code in the number over the default country', () => {
    expect(parseOk('+442079460958', { defaultCountry: 'US' }).country).toBe('GB');
  });

  it('accepts a lower-case default country at runtime', () => {
    const defaultCountry = 'in' as CountryCode;
    expect(parseOk('9876543210', { defaultCountry }).country).toBe('IN');
  });

  it.each([
    '+1 (202) 555-0123',
    '+1.202.555.0123',
    '(+1) 202 555 0123',
    '  +12025550123\n',
    '\uFF0B12025550123',
    '\u202A+1 202 555 0123\u202C',
    'tel:+1-202-555-0123',
    'TEL:+12025550123',
    'tel:2025550123;phone-context=+1',
  ])('normalises %j', (input) => {
    expect(parseOk(input).e164).toBe('+12025550123');
  });

  it('drops an optional trunk prefix written in brackets', () => {
    expect(parseOk('+44 (0)20 7946 0958').e164).toBe('+442079460958');
  });

  it.each([
    '+12025550123 ext. 42',
    '+12025550123 x42',
    '+12025550123;ext=42',
    'tel:+12025550123;ext=42',
  ])('reads the extension in %s', (input) => {
    expect(parseOk(input)).toMatchObject({ e164: '+12025550123', extension: '42' });
  });

  it.each([
    ['+12025550123', 'US'],
    ['+14165550123', 'CA'],
    ['+442079460958', 'GB'],
    ['+441481960194', 'GG'],
    ['+74951234567', 'RU'],
    ['+77012345678', 'KZ'],
  ])('tells apart countries sharing a calling code: %s is %s', (input, country) => {
    expect(parseOk(input).country).toBe(country);
  });

  it('returns no country for non-geographic numbers', () => {
    expect(parseOk('+80012345678')).toMatchObject({
      country: undefined,
      dialCode: '800',
      isValid: true,
    });
  });

  it('parses an incomplete number and flags it', () => {
    expect(parseOk('+1202555012')).toMatchObject({ isPossible: false, isValid: false });
  });

  it('survives a JSON round trip', () => {
    const phoneNumber = parseOk('+12025550123 x42');
    expect(JSON.parse(JSON.stringify(phoneNumber))).toEqual(phoneNumber);
  });
});

describe('parsePhoneNumber errors', () => {
  it.each([
    ['', undefined, 'NOT_A_NUMBER'],
    ['   ', undefined, 'NOT_A_NUMBER'],
    ['+', undefined, 'NOT_A_NUMBER'],
    ['hello', undefined, 'NOT_A_NUMBER'],
    ['call +12025550123 now', undefined, 'NOT_A_NUMBER'],
    ['1-800-FLOWERS', 'US', 'NOT_A_NUMBER'],
    ['2025550123', undefined, 'MISSING_COUNTRY'],
    ['2025550123', 'ZZ', 'UNSUPPORTED_COUNTRY'],
    ['2025550123', 'toString', 'UNSUPPORTED_COUNTRY'],
    ['+9991234567', undefined, 'UNKNOWN_DIAL_CODE'],
    ['+9991234567', 'IN', 'UNKNOWN_DIAL_CODE'],
    ['+9991234567', 'ZZ', 'UNKNOWN_DIAL_CODE'],
    ['00 999 123456', 'IN', 'UNKNOWN_DIAL_CODE'],
    ['+1', undefined, 'TOO_SHORT'],
    ['1', 'US', 'TOO_SHORT'],
    ['+1202555012345678901', undefined, 'TOO_LONG'],
    ['+1'.padEnd(10_000, '2'), undefined, 'TOO_LONG'],
  ])('%j with default country %s gives %s', (input, country, code) => {
    const defaultCountry = country as CountryCode | undefined;
    expect(parseErrorCode(input, { defaultCountry })).toBe(code);
  });

  it('includes a developer message', () => {
    const result = parsePhoneNumber('2025550123');
    expect(!result.ok && result.error.message).toContain('defaultCountry');
  });

  it.each([undefined, null, 12025550123, {}])('does not throw for %j', (input) => {
    expect(parseErrorCode(input as string)).toBe('NOT_A_NUMBER');
  });

  it('ignores an unsupported default country when the number has a calling code', () => {
    const defaultCountry = 'ZZ' as CountryCode;
    expect(parseOk('+12025550123', { defaultCountry }).country).toBe('US');
  });
});
