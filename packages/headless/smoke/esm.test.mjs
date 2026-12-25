// Runs against the built package through its own "exports" map.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPhoneInputController } from 'intlkit-headless';

test('ESM build works', () => {
  const controller = createPhoneInputController({ defaultCountry: 'US' });
  controller.handleInput({ text: '2025550123' });
  assert.equal(controller.getState().value, '+12025550123');
});
