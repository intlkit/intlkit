# intlkit

Parse, format and validate international phone numbers. The package is typed, uses no DOM or Node APIs, so the same code runs in browsers and on servers.

> Not published to npm yet. The API can change before 1.0.

## Parse

```ts
import { parsePhoneNumber } from 'intlkit';

const result = parsePhoneNumber('(202) 555-0123 x42', { defaultCountry: 'US' });

if (result.ok) {
  result.phoneNumber;
  // {
  //   e164: '+12025550123',
  //   country: 'US',
  //   dialCode: '1',
  //   nationalNumber: '2025550123',
  //   extension: '42',
  //   isPossible: true,
  //   isValid: true,
  // }
} else {
  result.error.code;
}
```

Bad input returns an error result; it does not throw.

| Error code            | Cause                                                        |
| --------------------- | ------------------------------------------------------------ |
| `NOT_A_NUMBER`        | Empty input, or text that is not part of a phone number      |
| `MISSING_COUNTRY`     | No calling code in the input and no `defaultCountry`         |
| `UNSUPPORTED_COUNTRY` | No calling code in the input and an unknown `defaultCountry` |
| `UNKNOWN_DIAL_CODE`   | The calling code is not assigned                             |
| `TOO_SHORT`           | Too few digits to read as a phone number                     |
| `TOO_LONG`            | Too many digits or characters                                |

`ok: true` means the input could be read. An incomplete number such as `+1202555012` parses with `isPossible: false`, so check `isValid` or `isPossible` before you store `e164`.

`country` is `undefined` for numbers that belong to no single country, such as `+800` freephone.

## Format

```ts
import { formatPhoneNumber } from 'intlkit';

formatPhoneNumber('+919876543210'); // '+91 98765 43210'
formatPhoneNumber('+919876543210', { format: 'NATIONAL' }); // '098765 43210'
formatPhoneNumber('+919876543210', { format: 'E164' }); // '+919876543210'
formatPhoneNumber('+919876543210', { format: 'RFC3966' }); // 'tel:+919876543210'
formatPhoneNumber('hello'); // undefined
```

`E164` leaves out the extension. The other formats include it.

To format a number while it is being typed, use `formatIncompletePhoneNumber`:

```ts
import { formatIncompletePhoneNumber } from 'intlkit';

formatIncompletePhoneNumber('20255', { defaultCountry: 'US' });
// { text: '(202) 55', e164: '+120255', country: 'US', dialCode: undefined }
```

## Validate

```ts
import { isPossiblePhoneNumber, isValidPhoneNumber } from 'intlkit';

isPossiblePhoneNumber('+11234567890'); // true, the length is right
isValidPhoneNumber('+11234567890'); // false, no such area code
isValidPhoneNumber('98765 43210', { defaultCountry: 'IN' }); // true
```

`getPhoneNumberProblem` gives the reason, or `undefined` for a valid number. It returns the error codes above, plus `INVALID_LENGTH` and `INVALID_NUMBER`:

```ts
import { getPhoneNumberProblem } from 'intlkit';

getPhoneNumberProblem('+1202555'); // 'TOO_SHORT'
getPhoneNumberProblem('+11234567890'); // 'INVALID_NUMBER'
getPhoneNumberProblem('+12025550123'); // undefined
```

- A valid number matches a numbering plan pattern. It can still be unassigned, disconnected or unreachable. Send a code to the number to confirm that it works.
- Numbering plans change. An old version of the metadata can reject a new number range, so keep `libphonenumber-js` up to date.
- `defaultCountry` does not restrict the result. To accept one country only, parse the number and compare `country`.

## Countries

```ts
import {
  getCountries,
  getCountriesByDialCode,
  getCountryByCode,
  getCountryName,
  getDialCode,
  searchCountries,
} from 'intlkit';

getCountryByCode('IN'); // { code: 'IN', dialCode: '91', name: 'India' }
getDialCode('IN'); // '91'
getCountryName('DE', { locale: 'de' }); // 'Deutschland'
getCountriesByDialCode('44'); // GB, GG, IM, JE (main country first)
searchCountries('cote'); // Côte d’Ivoire
searchCountries('+91'); // India
getCountries({ locale: 'fr' }); // every country, sorted by French name
```

- Dial codes are strings of digits without `+`.
- Lookups return `undefined` for unknown codes and ignore case.
- Names come from the runtime's `Intl.DisplayNames`. The default locale is `en` on every runtime, so server and browser output match. Exact spelling can differ between runtime versions.
- The list has 245 countries and territories. It includes `AC`, `TA` and `XK`, which are outside the official ISO 3166-1 list. It leaves out places without their own numbering plan entry, such as Antarctica (`AQ`).

## Requirements

Node 22 or later, or a browser with ES2022 support. ES module and CommonJS builds are included.

## License

[MIT](LICENSE). Phone number metadata comes from [libphonenumber-js](https://gitlab.com/catamphetamine/libphonenumber-js) (MIT), which builds it from Google's [libphonenumber](https://github.com/google/libphonenumber) (Apache 2.0).
