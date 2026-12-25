import type { CountryCode } from './metadata';

/** Output formats accepted by `formatPhoneNumber`. */
export type PhoneNumberFormat = 'E164' | 'INTERNATIONAL' | 'NATIONAL' | 'RFC3966';

export interface ParsePhoneNumberOptions {
  /**
   * Country used to read numbers written without a `+` prefix. Numbers that carry
   * their own calling code ignore it.
   */
  readonly defaultCountry?: CountryCode | undefined;
}

export interface FormatPhoneNumberOptions extends ParsePhoneNumberOptions {
  /** Defaults to `'INTERNATIONAL'`. */
  readonly format?: PhoneNumberFormat | undefined;
}

/** A parsed phone number. A plain object, safe to serialise. */
export interface PhoneNumber {
  /**
   * `+` followed by the calling code and national number, without the extension.
   * Present even when `isPossible` is false, so check validity before storing it.
   */
  readonly e164: string;
  /**
   * `undefined` when the number belongs to no single country, such as `+800`
   * international freephone, or when its digits match no country sharing the code.
   */
  readonly country: CountryCode | undefined;
  /** Country calling code, digits only: `'91'`. */
  readonly dialCode: string;
  /** National significant number, digits only, without the trunk prefix. */
  readonly nationalNumber: string;
  readonly extension: string | undefined;
  /** The number has a length the numbering plan allows. */
  readonly isPossible: boolean;
  /**
   * The number matches a numbering plan pattern. This does not mean the number is
   * assigned, active or reachable.
   */
  readonly isValid: boolean;
}

export type PhoneNumberErrorCode =
  /** The input is empty or contains text that is not part of a phone number. */
  | 'NOT_A_NUMBER'
  /** The input has no calling code and no `defaultCountry` was given. */
  | 'MISSING_COUNTRY'
  /** The input has no calling code and `defaultCountry` is not supported. */
  | 'UNSUPPORTED_COUNTRY'
  /** The input starts with a calling code that is not assigned. */
  | 'UNKNOWN_DIAL_CODE'
  /** Too few digits to read as a phone number. */
  | 'TOO_SHORT'
  /** Too many digits or characters to read as a phone number. */
  | 'TOO_LONG';

export interface PhoneNumberError {
  readonly code: PhoneNumberErrorCode;
  /** English text for developers. Use `code` to choose text shown to users. */
  readonly message: string;
}

export type ParsePhoneNumberResult =
  | { readonly ok: true; readonly phoneNumber: PhoneNumber }
  | { readonly ok: false; readonly error: PhoneNumberError };

export type PhoneNumberProblem =
  | PhoneNumberErrorCode
  /** The length is between two allowed lengths. */
  | 'INVALID_LENGTH'
  /** The length is right, but the digits match no numbering plan pattern. */
  | 'INVALID_NUMBER';

/** The result of formatting a number that may be incomplete. */
export interface IncompletePhoneNumber {
  /** The input with formatting for the digits so far. */
  readonly text: string;
  /**
   * `+`, calling code and the national digits so far. `undefined` when there are no
   * digits or the calling code is not known.
   */
  readonly e164: string | undefined;
  /** `undefined` until the digits identify one country. */
  readonly country: CountryCode | undefined;
  /** The calling code written in the input. `undefined` for national input. */
  readonly dialCode: string | undefined;
}

export interface Country {
  /** ISO 3166-1 alpha-2 code, or `AC`, `TA`, `XK` (see `getCountries`). */
  readonly code: CountryCode;
  /** Country calling code, digits only: `'91'`. Several countries can share one. */
  readonly dialCode: string;
  /** Display name in the requested locale. */
  readonly name: string;
}

export interface CountryLocaleOptions {
  /**
   * BCP 47 locale for country names. Defaults to `'en'` on every runtime, so server
   * and browser output match. A malformed tag throws a `RangeError`.
   */
  readonly locale?: string | undefined;
}
