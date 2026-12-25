import {
  type EnginePhoneNumber,
  getLengthProblem,
  runEngine,
  runIncompleteEngine,
} from './engine';
import type {
  FormatPhoneNumberOptions,
  IncompletePhoneNumber,
  ParsePhoneNumberOptions,
  ParsePhoneNumberResult,
  PhoneNumber,
  PhoneNumberErrorCode,
  PhoneNumberFormat,
  PhoneNumberProblem,
} from './types';

const ERROR_MESSAGES: Record<PhoneNumberErrorCode, string> = {
  NOT_A_NUMBER: 'The input is not a phone number.',
  MISSING_COUNTRY:
    'The input has no calling code. Start it with "+" or pass `defaultCountry`.',
  UNSUPPORTED_COUNTRY: '`defaultCountry` is not a supported country code.',
  UNKNOWN_DIAL_CODE: 'The calling code is not assigned to any country or service.',
  TOO_SHORT: 'The input has too few digits to be a phone number.',
  TOO_LONG: 'The input is too long to be a phone number.',
};

const ENGINE_FORMATS = {
  E164: 'E.164',
  INTERNATIONAL: 'INTERNATIONAL',
  NATIONAL: 'NATIONAL',
  RFC3966: 'RFC3966',
} as const satisfies Record<PhoneNumberFormat, string>;

/**
 * Parses a phone number. Bad input returns an error result; it does not throw.
 *
 * The whole input must be a phone number. Text around the number is rejected.
 *
 * @example
 * const result = parsePhoneNumber('098765 43210', { defaultCountry: 'IN' });
 * if (result.ok) result.phoneNumber.e164; // '+919876543210'
 * else result.error.code;
 */
export function parsePhoneNumber(
  input: string,
  options?: ParsePhoneNumberOptions,
): ParsePhoneNumberResult {
  const result = runEngine(input, options);
  return result.ok
    ? { ok: true, phoneNumber: toPhoneNumber(result.number) }
    : { ok: false, error: { code: result.code, message: ERROR_MESSAGES[result.code] } };
}

/**
 * Formats a phone number, or returns `undefined` when the input cannot be parsed.
 *
 * Numbers that parse but are not valid are still formatted. The `E164` format omits
 * the extension; the other formats include it.
 *
 * @example
 * formatPhoneNumber('+919876543210'); // '+91 98765 43210'
 * formatPhoneNumber(input, { format: 'E164' }) ?? input;
 */
export function formatPhoneNumber(
  input: string,
  options: FormatPhoneNumberOptions = {},
): string | undefined {
  const result = runEngine(input, options);
  if (!result.ok) return undefined;
  return result.number.format(ENGINE_FORMATS[options.format ?? 'INTERNATIONAL']);
}

/**
 * Checks that the number has a length its numbering plan allows. Looser than
 * `isValidPhoneNumber`, and less affected by newly assigned number ranges.
 */
export function isPossiblePhoneNumber(
  input: string,
  options?: ParsePhoneNumberOptions,
): boolean {
  const result = runEngine(input, options);
  return result.ok && result.number.isPossible();
}

/**
 * Checks that the number matches a numbering plan pattern. This does not mean the
 * number is assigned, active or reachable.
 *
 * `defaultCountry` does not restrict the result: a valid `+44` number passes with
 * `defaultCountry: 'US'`.
 */
export function isValidPhoneNumber(
  input: string,
  options?: ParsePhoneNumberOptions,
): boolean {
  const result = runEngine(input, options);
  return result.ok && result.number.isValid();
}

/**
 * Returns the reason a number is not valid, or `undefined` when it is valid. Use it
 * to choose a form error message.
 *
 * @example
 * getPhoneNumberProblem('+1202555'); // 'TOO_SHORT'
 */
export function getPhoneNumberProblem(
  input: string,
  options?: ParsePhoneNumberOptions,
): PhoneNumberProblem | undefined {
  const result = runEngine(input, options);
  if (!result.ok) return result.code;
  if (result.number.isValid()) return undefined;
  return result.number.isPossible() ? 'INVALID_NUMBER' : getLengthProblem(result.number);
}

/**
 * Formats a number while it is being typed.
 *
 * @example
 * formatIncompletePhoneNumber('20255', { defaultCountry: 'US' }).text; // '(202) 55'
 */
export function formatIncompletePhoneNumber(
  input: string,
  options: ParsePhoneNumberOptions = {},
): IncompletePhoneNumber {
  const { text, formatter } = runIncompleteEngine(input, options);
  return {
    text,
    e164: formatter.getNumberValue(),
    country: formatter.getCountry(),
    dialCode: formatter.getCallingCode(),
  };
}

function toPhoneNumber(number: EnginePhoneNumber): PhoneNumber {
  return {
    e164: number.number,
    country: number.country,
    dialCode: number.countryCallingCode,
    nationalNumber: number.nationalNumber,
    extension: number.ext,
    isPossible: number.isPossible(),
    isValid: number.isValid(),
  };
}
