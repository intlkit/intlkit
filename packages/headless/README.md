# intlkit-headless

The state behind a phone input, without a user interface. Use it to build a phone input for a framework or design that intlkit does not cover.

> Not published to npm yet. The API can change before 1.0.

## Phone input

```ts
import { createPhoneInputController } from 'intlkit-headless';

const controller = createPhoneInputController({ defaultCountry: 'US' });
const input = document.querySelector('input');

controller.subscribe((state) => console.log(state));

input.addEventListener('input', (event) => {
  // Formats the text and keeps the caret next to the same digit.
  controller.handleInputElement(input, event.inputType);
});
```

After typing `2025550123`, `controller.getState()` returns:

```ts
{
  text: '(202) 555-0123',
  value: '+12025550123',
  country: 'US',
  isValid: true,
  error: undefined,
}
```

| Option           | Meaning                                                             |
| ---------------- | ------------------------------------------------------------------- |
| `defaultCountry` | Country selected at the start                                       |
| `defaultValue`   | Starting number                                                     |
| `mode`           | `'national'` (default) or `'international'`                         |
| `countries`      | Countries a number can belong to. Others give `COUNTRY_NOT_ALLOWED` |

`setNumber`, `setCountry`, `reset` and `destroy` control it from code. `handleInput` does the same work as `handleInputElement` without an element.

## Country picker

`createCountryPicker` holds the state of a searchable country list: open or closed, query, matching countries and the active item.

```ts
import { createCountryPicker } from 'intlkit-headless';

const picker = createCountryPicker({
  preferredCountries: ['IN', 'US'],
  onSelect: (country) => controller.setCountry(country.code),
});

picker.open('US');
picker.setQuery('germ');
picker.handleKey('Enter'); // selects Germany and closes
```

## Limits

- Extensions are dropped from pasted numbers.
- The input rewrites its text, so the browser's own undo does not restore earlier text.

## License

[MIT](LICENSE)
