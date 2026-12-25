import { describe, expect, it } from 'vitest';
import { isPossiblePhoneNumber, isValidPhoneNumber } from '../src/index';

describe('isPossiblePhoneNumber and isValidPhoneNumber', () => {
  it.each([
    // input, possible, valid
    ['+919876543210', true, true],
    ['+80012345678', true, true],
    // Right length, but no US number has an area code starting with 1.
    ['+11234567890', true, false],
    ['+1202555012', false, false],
    ['+9991234567', false, false],
    ['2025550123', false, false],
    ['call +12025550123 now', false, false],
    ['', false, false],
  ])('%j: possible %s, valid %s', (input, possible, valid) => {
    expect(isPossiblePhoneNumber(input)).toBe(possible);
    expect(isValidPhoneNumber(input)).toBe(valid);
  });

  it('reads national input with a default country', () => {
    expect(isValidPhoneNumber('98765 43210', { defaultCountry: 'IN' })).toBe(true);
    expect(isPossiblePhoneNumber('98765 43210', { defaultCountry: 'IN' })).toBe(true);
    expect(isValidPhoneNumber('98765 43210', { defaultCountry: 'US' })).toBe(false);
  });

  it('does not restrict numbers to the default country', () => {
    expect(isValidPhoneNumber('+442079460958', { defaultCountry: 'US' })).toBe(true);
  });
});
