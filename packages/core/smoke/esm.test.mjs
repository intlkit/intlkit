// Runs against the built package through its own "exports" map.
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPhoneNumber, getCountriesByDialCode, parsePhoneNumber } from 'intlkit';

test('ESM build works', () => {
  assert.equal(parsePhoneNumber('+919876543210').phoneNumber.country, 'IN');
  assert.equal(formatPhoneNumber('+919876543210'), '+91 98765 43210');
  assert.equal(getCountriesByDialCode('44').length, 4);
});
