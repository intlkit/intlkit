# Architecture

## Packages

| Folder              | npm name           | Depends on          | Status      |
| ------------------- | ------------------ | ------------------- | ----------- |
| `packages/core`     | `intlkit`          | `libphonenumber-js` | Implemented |
| `packages/headless` | `intlkit-headless` | `intlkit`           | Planned     |
| `packages/vanilla`  | to be decided      | headless            | Planned     |
| `packages/react`    | `intlkit-react`    | headless, React     | Planned     |

`intlkit` contains the core only. UI code stays out of it so that a server that validates numbers does not install or load DOM code. The core sources are type-checked without DOM or Node types (`tsconfig.build.json`), so using `window` or `process` there fails CI.

## Core modules

| File           | Responsibility                                                       |
| -------------- | -------------------------------------------------------------------- |
| `types.ts`     | Public types                                                         |
| `metadata.ts`  | Chooses the metadata set and checks country codes                    |
| `engine.ts`    | Calls the `libphonenumber-js` parser, cleans input, maps error codes |
| `phone.ts`     | Public parse, format and validate functions                          |
| `countries.ts` | Public country functions, search and the per-locale cache            |

Engine classes do not appear in results. The `CountryCode` type is re-exported from the engine so that it matches the installed metadata.

## Decisions

### Numbering rules come from `libphonenumber-js`

Version 1.13.19 is MIT licensed and has no dependencies. Google's own JavaScript build, `google-libphonenumber`, has no choice of metadata sets. `libphonenumber-js` stays an external dependency, so users receive metadata updates without an intlkit release.

### The full metadata set is the default

Bundled and minified with esbuild 0.28.2, importing `parsePhoneNumberWithError` from each `libphonenumber-js` 1.13.19 entry:

| Metadata | Minified | gzip    |
| -------- | -------- | ------- |
| `min`    | 121.3 kB | 29.2 kB |
| `max`    | 194.4 kB | 49.5 kB |

The built `intlkit` package with every export is 196.2 kB minified and 50.8 kB gzip.

A test of 40,000 random national numbers across 10 countries found 9,807 that `min` accepts and `max` rejects. No number went the other way. A validator with that many false positives is a poor default, so `max` costs 20.3 kB gzip more and is used. An `intlkit/min` entry can be added later without breaking users.

### Parsing returns a result object

`parsePhoneNumber` returns `{ ok: true, phoneNumber }` or `{ ok: false, error }`. Bad input is normal in a form, and TypeScript makes the caller check `ok` before reading fields. The error code separates three causes that the engine reports as one `INVALID_COUNTRY`: no country, unsupported default country, and unknown calling code.

### The whole input must be a phone number

By default the engine finds a number inside other text, so `call +12025550123 now` counts as valid. intlkit turns this off. `engine.ts` then accepts common forms that strict mode rejects: surrounding spaces, invisible direction marks, `tel:` prefixes, a full-width plus sign, and `(+1)`.

### Country names come from `Intl.DisplayNames`

This adds no bytes and covers every locale the runtime supports. Spelling can differ between runtime versions. The default locale is fixed to `en`, because using the runtime's locale would make server and browser HTML differ.

### Tool versions

- TypeScript is held at 6.0. typescript-eslint 8.77 supports TypeScript below 6.1, and TypeScript 7 is current.
- tsdown builds the packages. It runs on Rolldown, writes both module formats with type declarations, and runs publint and Are The Types Wrong on the output. It is below 1.0, which affects contributors and not users.

## Risks

- Country names or sort order can change when a runtime updates its locale data. Tests check few exact names for this reason.
- Country utilities import the same metadata as the parser. An app that only needs a country list still loads all of it.
- Metadata updates can change validation results in a patch release of `libphonenumber-js`.
