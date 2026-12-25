import type { CountryCode } from 'intlkit';
import { describe, expect, it, vi } from 'vitest';
import {
  createPhoneInputController,
  type PhoneInputController,
  type PhoneInputOptions,
} from '../src/index';

/** Types, deletes and pastes the way a browser input does. `|` marks the caret. */
function createUser(options?: PhoneInputOptions) {
  const controller = createPhoneInputController(options);
  let caret = controller.getState().text.length;
  const edit = (text: string, position: number, inputType: string) => {
    caret = controller.handleInput({ text, caret: position, inputType });
  };
  const user = {
    controller,
    type(characters: string) {
      for (const character of characters) {
        const { text } = controller.getState();
        const next = text.slice(0, caret) + character + text.slice(caret);
        edit(next, caret + 1, 'insertText');
      }
      return user;
    },
    paste(pasted: string) {
      edit(pasted, pasted.length, 'insertFromPaste');
      return user;
    },
    backspace(times = 1) {
      for (let i = 0; i < times && caret > 0; i++) {
        const { text } = controller.getState();
        const next = text.slice(0, caret - 1) + text.slice(caret);
        edit(next, caret - 1, 'deleteContentBackward');
      }
      return user;
    },
    deleteForward() {
      const { text } = controller.getState();
      edit(text.slice(0, caret) + text.slice(caret + 1), caret, 'deleteContentForward');
      return user;
    },
    moveTo(position: number) {
      caret = position;
      return user;
    },
    view() {
      const { text } = controller.getState();
      return `${text.slice(0, caret)}|${text.slice(caret)}`;
    },
    state: () => controller.getState(),
  };
  return user;
}

const US = { defaultCountry: 'US' } as const;
const international = (defaultCountry?: CountryCode) =>
  ({ mode: 'international', defaultCountry }) as const;

describe('typing in national mode', () => {
  it('formats each digit and reports the number', () => {
    const user = createUser(US).type('2025550123');
    expect(user.view()).toBe('(202) 555-0123|');
    expect(user.state()).toEqual({
      text: '(202) 555-0123',
      value: '+12025550123',
      country: 'US',
      isValid: true,
      error: undefined,
    });
  });

  it('reports an incomplete number', () => {
    const user = createUser(US).type('20255');
    expect(user.state()).toMatchObject({
      value: '+120255',
      isValid: false,
      error: 'TOO_SHORT',
    });
  });

  it('ignores characters that are not part of a number', () => {
    expect(createUser(US).type('20a2-5+5').view()).toBe('(202) 55|');
  });

  it('accepts Arabic and full-width digits', () => {
    expect(createUser(US).type('٢٠٢５５').view()).toBe('(202) 55|');
  });

  it('works without a country', () => {
    const user = createUser().type('123');
    expect(user.state()).toMatchObject({ text: '123', value: '123', country: undefined });
    expect(user.state().error).toBe('MISSING_COUNTRY');
  });

  it('switches country when a calling code is typed', () => {
    const user = createUser(US).type('+44');
    expect(user.state()).toMatchObject({ country: 'GB', value: '', error: undefined });
    expect(user.type('2079460958').state()).toMatchObject({
      country: 'GB',
      value: '+442079460958',
      isValid: true,
    });
  });

  it('keeps the country while a shared calling code is ambiguous', () => {
    const user = createUser({ defaultCountry: 'CA' }).type('+1202');
    expect(user.state().country).toBe('CA');
    expect(user.type('5550123').state().country).toBe('US');
  });

  it('has no country for a non-geographic number', () => {
    expect(createUser(US).type('+80012345678').state()).toMatchObject({
      country: undefined,
      isValid: true,
    });
  });
});

describe('caret position', () => {
  it('stays after the typed digit in the middle of the text', () => {
    const user = createUser(US).type('202555012').moveTo(4).type('9');
    expect(user.view()).toBe('(202) 9|55-5012');
  });

  it('stays in place when an unusable character is typed', () => {
    const user = createUser(US).type('2025550123').moveTo(2).type('x');
    expect(user.view()).toBe('(2|02) 555-0123');
  });

  it('deletes through separators with Backspace', () => {
    const user = createUser(US).type('202');
    expect(user.view()).toBe('(202)|');
    expect(user.backspace().state().value).toBe('+120');
    expect(user.backspace(2).view()).toBe('|');
  });

  it('deletes the digit before a separator in the middle of the text', () => {
    const user = createUser(US).type('2025550123').moveTo(6).backspace();
    expect(user.state().value).toBe('+1205550123');
  });

  it('deletes the digit after a separator with Delete', () => {
    const user = createUser(US).type('2025550123').moveTo(4).deleteForward();
    expect(user.state().value).toBe('+1202550123');
    expect(user.state().text.slice(0, 4)).toBe('(202');
  });

  it('updates an input element', () => {
    const controller = createPhoneInputController(US);
    const element = { value: '20255', selectionStart: 5, setSelectionRange: vi.fn() };
    controller.handleInputElement(element, 'insertText');
    expect(element.value).toBe('(202) 55');
    expect(element.setSelectionRange).toHaveBeenCalledWith(8, 8);
  });
});

describe('pasting', () => {
  it.each([
    ['+44 20 7946 0958', 'GB', '020 7946 0958|', '+442079460958'],
    ['tel:+1-202-555-0123', 'US', '(202) 555-0123|', '+12025550123'],
    ['098765 43210', 'IN', '098765 43210|', '+919876543210'],
    // The input has no place for an extension.
    ['+1 202 555 0123 ext. 42', 'US', '(202) 555-0123|', '+12025550123'],
  ])('%s', (pasted, country, view, value) => {
    const user = createUser({ defaultCountry: 'IN' }).paste(pasted);
    expect(user.view()).toBe(view);
    expect(user.state()).toMatchObject({ country, value, isValid: true });
  });

  it('replaces a formatted number with the same unformatted number', () => {
    const user = createUser(US).type('2025550123').paste('2025550123');
    expect(user.state().value).toBe('+12025550123');
  });

  it('accepts a full-width plus sign', () => {
    expect(createUser(US).paste('\uFF0B919876543210').state().country).toBe('IN');
  });

  it('keeps the digits of text that is not a phone number', () => {
    expect(createUser(US).paste('order 2025').state().value).toBe('+12025');
  });

  it('drops text without digits', () => {
    expect(createUser(US).paste('hello').state()).toMatchObject({ text: '', value: '' });
  });
});

describe('international mode', () => {
  it('adds the calling code of the selected country', () => {
    const user = createUser(international('IN')).type('98765');
    expect(user.view()).toBe('+91 98765|');
    expect(user.state().value).toBe('+9198765');
  });

  it('reads digits as a calling code when no country is selected', () => {
    expect(createUser(international()).type('91').state()).toMatchObject({
      text: '+91',
      country: 'IN',
    });
  });

  it('shows the calling code after a country is selected, and stays empty', () => {
    const { controller } = createUser(international('IN'));
    controller.setCountry('GB');
    expect(controller.getState()).toMatchObject({
      text: '+44',
      value: '',
      country: 'GB',
    });
  });

  it('replaces the calling code and keeps the national digits', () => {
    const { controller } = createUser(international('IN')).type('98765');
    controller.setCountry('GB');
    expect(controller.getState().value).toBe('+4498765');
  });

  it('treats a plus sign alone as empty', () => {
    expect(createUser(international()).type('+').state()).toMatchObject({
      text: '+',
      value: '',
      error: undefined,
    });
  });

  it('can be cleared', () => {
    const user = createUser(international('IN')).type('98').backspace(10);
    expect(user.state()).toMatchObject({ text: '', value: '' });
  });

  it('keeps one calling code when the plus sign is deleted', () => {
    const user = createUser(international('IN')).type('98765').moveTo(1).backspace();
    expect(user.state().value).toBe('+9198765');
  });

  it('keeps the calling code when a digit is typed before it', () => {
    const user = createUser(international('IN')).type('98765').moveTo(0).type('4');
    expect(user.state().text.startsWith('+4')).toBe(true);
  });

  it('formats a pasted national number', () => {
    expect(createUser(international('IN')).paste('09876543210').view()).toBe(
      '+91 98765 43210|',
    );
  });
});

describe('setCountry', () => {
  it('keeps the national digits', () => {
    const { controller } = createUser(US).type('2079460958');
    controller.setCountry('GB');
    expect(controller.getState()).toMatchObject({
      text: '020 7946 0958',
      value: '+442079460958',
      country: 'GB',
      isValid: true,
    });
  });

  it('turns text with a calling code into national text', () => {
    const { controller } = createUser(US).type('+442079');
    controller.setCountry('FR');
    expect(controller.getState()).toMatchObject({ value: '+332079', country: 'FR' });
    expect(controller.getState().text).not.toContain('+');
  });

  it('keeps the chosen country when several share the calling code', () => {
    const { controller } = createUser(US).type('2025550123');
    controller.setCountry('CA');
    expect(controller.getState()).toMatchObject({ country: 'CA', value: '+12025550123' });
  });

  it('uses digits typed before any country was selected', () => {
    const { controller } = createUser().type('98765');
    controller.setCountry('IN');
    expect(controller.getState().value).toBe('+9198765');
  });

  it('ignores unknown countries', () => {
    const { controller } = createUser(US);
    controller.setCountry('ZZ' as CountryCode);
    expect(controller.getState().country).toBe('US');
  });
});

describe('setNumber', () => {
  it('selects the country and shows the national format', () => {
    const { controller } = createUser(US);
    controller.setNumber('+919876543210');
    expect(controller.getState()).toMatchObject({ text: '098765 43210', country: 'IN' });
  });

  it('clears the number and keeps the country', () => {
    const { controller } = createUser({ ...US, defaultValue: '+919876543210' });
    controller.setNumber('');
    expect(controller.getState()).toMatchObject({ text: '', value: '', country: 'IN' });
  });

  // A controlled React input sends every reported value back.
  it.each<[PhoneInputOptions, string]>([
    [US, '2025550123'],
    [{ defaultCountry: 'GB' }, '02079460958'],
    [{ defaultCountry: 'IN' }, '09876543210'],
    [{ defaultCountry: 'AR' }, '01123456789'],
    [{ defaultCountry: 'IT' }, '0669812345'],
    [international('IN'), '9876543210'],
    [US, '+442079460958'],
  ])('reports the same value after a round trip: %j %s', (options, digits) => {
    const user = createUser(options);
    for (const digit of digits) {
      user.type(digit);
      const { value } = user.state();
      const copy = createPhoneInputController({ ...options, defaultValue: value });
      expect(copy.getState().value).toBe(value);
    }
  });
});

describe('allowed countries', () => {
  const options = { defaultCountry: 'IN', countries: ['IN', 'CA'] } as const;

  it('reports numbers from other countries', () => {
    expect(createUser(options).paste('+442079460958').state()).toMatchObject({
      value: '+442079460958',
      country: undefined,
      isValid: false,
      error: 'COUNTRY_NOT_ALLOWED',
    });
  });

  it('accepts numbers from allowed countries', () => {
    expect(createUser(options).paste('+919876543210').state().isValid).toBe(true);
  });

  it('picks an allowed country for a shared calling code', () => {
    expect(createUser(options).type('+1').state().country).toBe('CA');
  });

  it('ignores a default country that is not allowed', () => {
    const user = createUser({ defaultCountry: 'US', countries: ['IN'] });
    expect(user.state().country).toBeUndefined();
  });
});

describe('lifecycle', () => {
  function record(controller: PhoneInputController) {
    const listener = vi.fn();
    return { listener, unsubscribe: controller.subscribe(listener) };
  }

  it('reports changes only', () => {
    const user = createUser(US);
    const { listener, unsubscribe } = record(user.controller);
    user.type('2');
    user.type('x');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    user.type('0');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('resets to the starting state', () => {
    const user = createUser({ ...US, defaultValue: '+919876543210' });
    user.controller.setNumber('+442079460958');
    user.controller.reset();
    expect(user.state()).toMatchObject({ value: '+919876543210', country: 'IN' });
  });

  it('stops reporting after destroy', () => {
    const user = createUser(US);
    const { listener } = record(user.controller);
    user.controller.destroy();
    user.type('2');
    expect(listener).not.toHaveBeenCalled();
  });
});
