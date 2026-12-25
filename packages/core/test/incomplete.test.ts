import { describe, expect, it } from 'vitest';
import { formatIncompletePhoneNumber, getPhoneNumberProblem } from '../src/index';

describe('formatIncompletePhoneNumber', () => {
  it('formats national digits with a default country', () => {
    expect(formatIncompletePhoneNumber('20255', { defaultCountry: 'US' })).toEqual({
      text: '(202) 55',
      e164: '+120255',
      country: 'US',
      dialCode: undefined,
    });
  });

  it('formats international digits', () => {
    expect(formatIncompletePhoneNumber('+9198765')).toEqual({
      text: '+91 98765',
      e164: '+9198765',
      country: 'IN',
      dialCode: '91',
    });
  });

  it('leaves the country open while several countries match', () => {
    expect(formatIncompletePhoneNumber('+1')).toMatchObject({
      country: undefined,
      dialCode: '1',
    });
  });

  it('handles input without digits', () => {
    expect(formatIncompletePhoneNumber('')).toMatchObject({ text: '', e164: undefined });
  });
});

describe('getPhoneNumberProblem', () => {
  it.each([
    ['+12025550123', undefined],
    ['+1202555', 'TOO_SHORT'],
    ['+120255501234', 'TOO_LONG'],
    ['+11234567890', 'INVALID_NUMBER'],
    ['2025550123', 'MISSING_COUNTRY'],
    ['hello', 'NOT_A_NUMBER'],
    // Australian numbers have 5 to 10 or 12 digits.
    ['+6112345678901', 'INVALID_LENGTH'],
  ])('%s gives %s', (input, problem) => {
    expect(getPhoneNumberProblem(input)).toBe(problem);
  });
});
