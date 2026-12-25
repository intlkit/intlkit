import {
  AsYouType,
  ParseError,
  parsePhoneNumberWithError,
  type PhoneNumber as EnginePhoneNumber,
  validatePhoneNumberLength,
} from 'libphonenumber-js/core';
import { metadata, toCountryCode } from './metadata';
import type { ParsePhoneNumberOptions, PhoneNumberErrorCode } from './types';

export type { EnginePhoneNumber };

export type EngineResult =
  { ok: true; number: EnginePhoneNumber } | { ok: false; code: PhoneNumberErrorCode };

// Zero-width and text-direction characters. Contact apps add them when copying.
const INVISIBLE_CHARACTERS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** Rewrites common ways of writing a number that the engine's strict mode rejects. */
function normalizeInput(input: string): string {
  let text = input
    .replace(INVISIBLE_CHARACTERS, '')
    .trim()
    .replace(/^\uFF0B/, '+');
  // The engine reads "tel:" itself only when the URI has a phone-context.
  if (/^tel:/i.test(text) && !text.includes(';phone-context=')) text = text.slice(4);
  // "(+1) 202 555 0123" becomes "+1 202 555 0123".
  return text.replace(/^\(\+(\d{1,3})\)/, '+$1 ');
}

export function runEngine(
  input: string,
  options: ParsePhoneNumberOptions = {},
): EngineResult {
  // Callers without TypeScript can pass undefined from an empty form field.
  if (typeof input !== 'string') return { ok: false, code: 'NOT_A_NUMBER' };

  const text = normalizeInput(input);
  const defaultCountry = toCountryCode(options.defaultCountry);
  try {
    const number = parsePhoneNumberWithError(
      text,
      // `extract: false` rejects text around the number. The engine otherwise
      // reports "call +12025550123 now" as a valid phone number.
      { extract: false, ...(defaultCountry && { defaultCountry }) },
      metadata,
    );
    return { ok: true, number };
  } catch (error) {
    if (!(error instanceof ParseError)) throw error;
    return { ok: false, code: toErrorCode(error.message, text, options, defaultCountry) };
  }
}

/** Formats partial input. Unlike `runEngine`, it ignores characters it cannot use. */
export function runIncompleteEngine(input: string, options: ParsePhoneNumberOptions) {
  const formatter = new AsYouType(toCountryCode(options.defaultCountry), metadata);
  return { text: formatter.input(input), formatter };
}

/** Explains why a number that parsed is not possible. */
export function getLengthProblem(
  number: EnginePhoneNumber,
): 'TOO_SHORT' | 'TOO_LONG' | 'INVALID_LENGTH' {
  const problem = validatePhoneNumberLength(number.number, metadata);
  return problem === 'TOO_SHORT' || problem === 'TOO_LONG' ? problem : 'INVALID_LENGTH';
}

function toErrorCode(
  engineCode: string,
  text: string,
  options: ParsePhoneNumberOptions,
  defaultCountry: string | undefined,
): PhoneNumberErrorCode {
  switch (engineCode) {
    case 'TOO_SHORT':
    case 'TOO_LONG':
      return engineCode;
    // The engine uses one code for three different causes.
    case 'INVALID_COUNTRY':
      if (text.includes('+') || defaultCountry) return 'UNKNOWN_DIAL_CODE';
      return options.defaultCountry ? 'UNSUPPORTED_COUNTRY' : 'MISSING_COUNTRY';
    default:
      return 'NOT_A_NUMBER';
  }
}
