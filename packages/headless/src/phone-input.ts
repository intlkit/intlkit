import {
  type CountryCode,
  formatIncompletePhoneNumber,
  formatPhoneNumber,
  getCountriesByDialCode,
  getCountryByCode,
  getDialCode,
  getPhoneNumberProblem,
  parsePhoneNumber,
  type PhoneNumberProblem,
} from 'intlkit';
import { createStore, type Listener } from './store';
import { indexAfterDialable, toAscii, toDialable } from './text';

/**
 * `'national'` shows numbers as people in the country write them, so the interface has
 * to show the calling code elsewhere. `'international'` keeps the calling code in the
 * text.
 */
export type PhoneInputMode = 'national' | 'international';

export type PhoneInputError = PhoneNumberProblem | 'COUNTRY_NOT_ALLOWED';

export interface PhoneInputOptions {
  /** Country selected at the start. Unsupported codes are ignored. */
  readonly defaultCountry?: CountryCode | undefined;
  /** Starting number, in E.164 or in the national format of `defaultCountry`. */
  readonly defaultValue?: string | undefined;
  /** Defaults to `'national'`. */
  readonly mode?: PhoneInputMode | undefined;
  /** Limits the countries a number can belong to. Defaults to every country. */
  readonly countries?: readonly CountryCode[] | undefined;
}

export interface PhoneInputState {
  /** Text to show in the input. */
  readonly text: string;
  /**
   * The number in E.164 form, incomplete while the user is typing. An empty string when
   * there is no number. Digits without `+` when no country is known.
   */
  readonly value: string;
  /** `undefined` when no country is selected or the number belongs to none. */
  readonly country: CountryCode | undefined;
  readonly isValid: boolean;
  /** Why the number is not valid. `undefined` for a valid number or an empty input. */
  readonly error: PhoneInputError | undefined;
}

export interface PhoneInputChange {
  /** The input's full text after the user's edit. */
  readonly text: string;
  /** Caret position after the edit. Defaults to the end of the text. */
  readonly caret?: number | null | undefined;
  /** `InputEvent.inputType`. Needed for deletions to work across separators. */
  readonly inputType?: string | undefined;
}

/** The part of `HTMLInputElement` that `handleInputElement` uses. */
export interface InputElementLike {
  value: string;
  readonly selectionStart: number | null;
  setSelectionRange: (start: number, end: number) => void;
}

export interface PhoneInputController {
  readonly mode: PhoneInputMode;
  getState: () => PhoneInputState;
  /** Calls the listener after each change. Returns a function that removes it. */
  subscribe: (listener: Listener<PhoneInputState>) => () => void;
  /** Applies a user edit and returns the new caret position. */
  handleInput: (change: PhoneInputChange) => number;
  /** Runs `handleInput` for an element, then updates its text and caret. */
  handleInputElement: (element: InputElementLike, inputType?: string) => void;
  /** Replaces the number. An empty string clears it and keeps the country. */
  setNumber: (number: string) => void;
  /** Selects a country and keeps the national digits. Ignores unknown countries. */
  setCountry: (country: CountryCode) => void;
  /** Returns to the starting number and country. */
  reset: () => void;
  /** Removes every listener. */
  destroy: () => void;
}

export function createPhoneInputController(
  options: PhoneInputOptions = {},
): PhoneInputController {
  const mode = options.mode ?? 'national';
  const allowed = options.countries && new Set(options.countries);
  const isAllowed = (code: CountryCode) => !allowed || allowed.has(code);

  const defaultCountry = findCountry(options.defaultCountry);
  const empty = createState('', defaultCountry);
  const store = createStore(
    options.defaultValue ? fromNumber(options.defaultValue, defaultCountry) : empty,
  );
  const initialState = store.getState();

  function findCountry(code: string | undefined): CountryCode | undefined {
    const country = code === undefined ? undefined : getCountryByCode(code)?.code;
    return country && isAllowed(country) ? country : undefined;
  }

  function createState(text: string, country: CountryCode | undefined): PhoneInputState {
    const { value, dialCode } = readText(text, country);
    // A calling code or a trunk "0" alone is not a number the user has entered.
    const emptyValue = `+${dialCode ?? (country && getDialCode(country)) ?? ''}`;
    const isEmpty = value === '' || value === '+' || value === emptyValue;
    if (isEmpty) return { text, value: '', country, isValid: false, error: undefined };

    const error = findError(value);
    return { text, value, country, isValid: error === undefined, error };
  }

  function findError(value: string): PhoneInputError | undefined {
    const problem = getPhoneNumberProblem(value);
    if (problem || !allowed) return problem;
    const result = parsePhoneNumber(value);
    const country = result.ok ? result.phoneNumber.country : undefined;
    return country && allowed.has(country) ? undefined : 'COUNTRY_NOT_ALLOWED';
  }

  /** Finds the country of a number written with a calling code. */
  function detectCountry(
    value: string,
    dialCode: string,
    current: CountryCode | undefined,
  ): CountryCode | undefined {
    const parsed = parsePhoneNumber(value);
    const exact =
      (parsed.ok ? parsed.phoneNumber.country : undefined) ??
      formatIncompletePhoneNumber(value).country;
    if (exact) return findCountry(exact);
    if (current && getDialCode(current) === dialCode) return current;
    return getCountriesByDialCode(dialCode).find(({ code }) => isAllowed(code))?.code;
  }

  function fromTypedText(dialable: string, current: CountryCode | undefined) {
    const { text } = formatIncompletePhoneNumber(dialable, { defaultCountry: current });
    const { value, dialCode } = readText(text, current);
    return createState(
      text,
      dialCode ? detectCountry(value, dialCode, current) : current,
    );
  }

  /** Builds the state for a number that arrives whole, by code or by pasting. */
  function fromNumber(number: string, current: CountryCode | undefined): PhoneInputState {
    const ascii = toAscii(number);
    const parsed = parsePhoneNumber(ascii, { defaultCountry: current });
    const typed = fromTypedText(
      parsed.ok ? parsed.phoneNumber.e164 : toDialable(ascii),
      current,
    );
    const { country, value } = typed;
    const dialCode = country && getDialCode(country);
    if (mode === 'international' || !dialCode || !value.startsWith(`+${dialCode}`)) {
      return typed;
    }
    return createState(toNationalText(value, dialCode, country), country);
  }

  function toNationalText(value: string, dialCode: string, country: CountryCode): string {
    const result = parsePhoneNumber(value);
    if (result.ok && result.phoneNumber.isValid) {
      return formatPhoneNumber(value, { format: 'NATIONAL' }) ?? '';
    }
    const digits = value.slice(1 + dialCode.length);
    return formatIncompletePhoneNumber(digits, { defaultCountry: country }).text;
  }

  function handleInput(change: PhoneInputChange): number {
    const previous = store.getState();
    const isDeletion = change.inputType?.startsWith('delete') ?? false;
    let raw = toAscii(change.text);
    let caret = change.caret ?? raw.length;

    if (isDeletion && raw && toDialable(raw) === toDialable(previous.text)) {
      // Only a separator was deleted, and formatting would add it back. The digit next
      // to it is removed too, so that Backspace always moves on.
      const index =
        change.inputType === 'deleteContentForward'
          ? indexAfterDialable(raw, countDialable(raw.slice(0, caret)) + 1) - 1
          : indexAfterDialable(raw, countDialable(raw.slice(0, caret))) - 1;
      if (index >= 0 && /[\d+]/.test(raw.charAt(index))) {
        raw = raw.slice(0, index) + raw.slice(index + 1);
        if (index < caret) caret = index;
      }
    }

    const added = toDialable(raw).length - toDialable(previous.text).length;
    const isWhole = added > 1 || /paste|drop|replacement/i.test(change.inputType ?? '');
    if (isWhole && parsePhoneNumber(raw, { defaultCountry: previous.country }).ok) {
      store.setState(fromNumber(raw, previous.country));
      return store.getState().text.length;
    }

    const dialable = mode === 'national' ? toDialable(raw) : toInternational(raw);
    store.setState(fromTypedText(dialable, previous.country));

    const { text } = store.getState();
    if (caret >= raw.length) return text.length;
    const prefixLength = raw.includes('+') ? 0 : dialable.length - toDialable(raw).length;
    return indexAfterDialable(text, countDialable(raw.slice(0, caret)) + prefixLength);

    function toInternational(input: string): string {
      const digits = input.replace(/\D/g, '');
      if (!digits) return input.includes('+') ? '+' : '';
      // Deleting the plus sign puts it back instead of adding a second calling code.
      if (input.includes('+') || isDeletion || !previous.country) return `+${digits}`;
      return (
        formatIncompletePhoneNumber(digits, { defaultCountry: previous.country }).e164 ??
        `+${digits}`
      );
    }
  }

  return {
    mode,
    getState: store.getState,
    subscribe: store.subscribe,
    destroy: store.destroy,
    handleInput,
    handleInputElement(element, inputType) {
      const caret = handleInput({
        text: element.value,
        caret: element.selectionStart,
        inputType,
      });
      element.value = store.getState().text;
      element.setSelectionRange(caret, caret);
    },
    setNumber(number) {
      const { country } = store.getState();
      store.setState(number ? fromNumber(number, country) : createState('', country));
    },
    setCountry(code) {
      const country = findCountry(code);
      const previous = store.getState();
      const dialCode = country && getDialCode(country);
      if (!dialCode || country === previous.country) return;

      const current = readText(previous.text, previous.country);
      const previousDialCode =
        current.dialCode ?? (previous.country && getDialCode(previous.country));
      const digits = current.value
        .replace(/^\+/, '')
        .slice(current.value.startsWith('+') ? (previousDialCode?.length ?? 0) : 0);
      const value = `+${dialCode}${digits}`;
      const text =
        mode === 'international'
          ? formatIncompletePhoneNumber(value).text
          : digits && toNationalText(value, dialCode, country);
      store.setState(createState(text, country));
    },
    reset() {
      store.setState(initialState);
    },
  };
}

/** Reads text as a number. `dialCode` is set when the text contains a calling code. */
function readText(text: string, country: CountryCode | undefined) {
  const incomplete = formatIncompletePhoneNumber(text, { defaultCountry: country });
  const parsed = parsePhoneNumber(text, { defaultCountry: country });
  // Some countries change digits between the two forms. Only the parser applies that
  // to complete numbers, for example in Argentina.
  const e164 = parsed.ok ? parsed.phoneNumber.e164 : incomplete.e164;
  return { value: e164 ?? toDialable(text), dialCode: incomplete.dialCode };
}

function countDialable(text: string): number {
  return text.replace(/[^\d+]/g, '').length;
}
