// Runs against the built package through its own "exports" map.
const assert = require('node:assert/strict');
const test = require('node:test');
const { createPhoneInputController } = require('intlkit-headless');

test('CommonJS build works', () => {
  const controller = createPhoneInputController({ defaultCountry: 'US' });
  controller.handleInput({ text: '2025550123' });
  assert.equal(controller.getState().value, '+12025550123');
});
