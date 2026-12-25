import type { CountryCode } from 'libphonenumber-js/core';
import metadata from 'libphonenumber-js/max/metadata';

export type { CountryCode };

// The "max" metadata set carries the full per-type number patterns. The smaller
// "min" set only checks a loose general pattern, so it accepts many numbers that
// are not in the numbering plan. See docs/architecture.md for the measurements.
export { metadata };

/** Resolves user-supplied text to a supported country code, ignoring case. */
export function toCountryCode(value: unknown): CountryCode | undefined {
  if (typeof value !== 'string') return undefined;
  const code = value.toUpperCase();
  return Object.hasOwn(metadata.countries, code) ? (code as CountryCode) : undefined;
}
