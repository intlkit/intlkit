# intlkit

International inputs, simplified.

intlkit is a phone number toolkit for JavaScript and TypeScript. It is in early development and is not on npm yet.

| Package                    | Contents                                                       | Status                  |
| -------------------------- | -------------------------------------------------------------- | ----------------------- |
| [`intlkit`](packages/core) | Parsing, formatting, validation, country and dial code lookups | Implemented, unreleased |
| Headless input engine      | Input state, formatting while typing, caret handling           | Planned                 |
| Vanilla and React inputs   | Accessible phone input with a searchable country list          | Planned                 |

```ts
import { parsePhoneNumber } from 'intlkit';

const result = parsePhoneNumber('098765 43210', { defaultCountry: 'IN' });

if (result.ok) {
  result.phoneNumber.e164; // '+919876543210'
} else {
  result.error.code; // for example 'NOT_A_NUMBER'
}
```

The full API is in the [package README](packages/core/README.md). Design decisions are in [docs/architecture.md](docs/architecture.md). To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
