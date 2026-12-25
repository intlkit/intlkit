# Contributing

## Setup

You need Node 22.18+, 24.11+ or 26+, and pnpm 12 (`npm install -g pnpm@12`).

```sh
pnpm install
pnpm check
```

`pnpm check` runs every step that CI runs. The steps can also run alone:

| Command                            | Purpose                                                    |
| ---------------------------------- | ---------------------------------------------------------- |
| `pnpm format`                      | Format all files with Prettier                             |
| `pnpm lint`                        | Run ESLint with type information                           |
| `pnpm typecheck`                   | Run the TypeScript compiler                                |
| `pnpm test`                        | Run unit tests with coverage (90% minimum)                 |
| `pnpm --filter intlkit test:watch` | Re-run unit tests on change                                |
| `pnpm build`                       | Build packages, then check types and exports of the output |
| `pnpm test:dist`                   | Load the built ES module and CommonJS files                |

## Pull requests

- Add a test for each bug fix and each new behaviour.
- Run `pnpm changeset` when a change affects users of a package.
- Explain any new runtime dependency in the pull request: its size, license and maintenance state.
- Read [docs/architecture.md](docs/architecture.md) before changing a public type.

## Wrong results for a phone number

Numbering rules come from Google's libphonenumber. Check the number in the [libphonenumber demo](https://libphonenumber.appspot.com/) first. If the demo gives the same result, report it to [libphonenumber](https://github.com/google/libphonenumber). If the results differ, open an issue here.
