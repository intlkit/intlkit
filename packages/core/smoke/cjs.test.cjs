// Runs against the built package through its own "exports" map.
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  formatPhoneNumber,
  getCountriesByDialCode,
  parsePhoneNumber,
} = require('intlkit');

test('CommonJS build works', () => {
  assert.equal(parsePhoneNumber('+919876543210').phoneNumber.country, 'IN');
  assert.equal(formatPhoneNumber('+919876543210'), '+91 98765 43210');
  assert.equal(getCountriesByDialCode('44').length, 4);
});
