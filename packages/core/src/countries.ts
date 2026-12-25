import {
  getCountries as getEngineCountries,
  getCountryCallingCode,
} from 'libphonenumber-js/core';
import { type CountryCode, metadata, toCountryCode } from './metadata';
import type { Country, CountryLocaleOptions } from './types';

const DEFAULT_LOCALE = 'en';

// Bounds memory on servers that take the locale from each request.
const MAX_CACHED_LOCALES = 20;

interface SearchEntry {
  readonly country: Country;
  readonly text: string;
}

interface LocaleData {
  readonly byCode: ReadonlyMap<CountryCode, Country>;
  /** Sorted by name. */
  readonly entries: readonly SearchEntry[];
}

const localeCache = new Map<string, LocaleData>();

// Common abbreviations that are not ISO codes. Without these, "uk" finds Ukraine only.
const ALIASES: Readonly<Record<string, CountryCode>> = { uk: 'GB', usa: 'US', uae: 'AE' };

/**
 * Returns every supported country, sorted by name in the requested locale.
 *
 * The list has the countries and territories with their own numbering plan entry.
 * That includes three codes outside the official ISO 3166-1 list: `AC` (Ascension
 * Island), `TA` (Tristan da Cunha) and `XK` (Kosovo).
 */
export function getCountries(options?: CountryLocaleOptions): Country[] {
  return getLocaleData(options).entries.map((entry) => entry.country);
}

/** Looks up a country by its two-letter code, ignoring case. */
export function getCountryByCode(
  code: string,
  options?: CountryLocaleOptions,
): Country | undefined {
  const countryCode = toCountryCode(code);
  return countryCode && getLocaleData(options).byCode.get(countryCode);
}

/** Returns the localised name of a supported country. */
export function getCountryName(
  code: string,
  options?: CountryLocaleOptions,
): string | undefined {
  return getCountryByCode(code, options)?.name;
}

/** Returns a country's calling code as digits: `getDialCode('IN')` is `'91'`. */
export function getDialCode(code: string): string | undefined {
  const countryCode = toCountryCode(code);
  return countryCode && getCountryCallingCode(countryCode, metadata);
}

/**
 * Returns every country that uses a calling code, with the main country first:
 * `'44'` gives `GB`, then `GG`, `IM` and `JE`. A leading `+` is accepted.
 */
export function getCountriesByDialCode(
  dialCode: string,
  options?: CountryLocaleOptions,
): Country[] {
  const { byCode } = getLocaleData(options);
  return getCodesByDialCode(dialCode.trim().replace(/^\+/, '')).flatMap(
    (code) => byCode.get(code) ?? [],
  );
}

/**
 * Finds countries by name, two-letter code or calling code. An empty query returns
 * every country.
 *
 * Name matching ignores case, accents and punctuation. Exact code matches come
 * first, then names starting with the query, then names with a later word starting
 * with it, then names containing it.
 */
export function searchCountries(
  query: string,
  options?: CountryLocaleOptions,
): Country[] {
  const { entries } = getLocaleData(options);
  const dialCode = /^\+?\s*(\d+)$/.exec(query.trim())?.[1];
  if (dialCode) return searchByDialCode(dialCode, entries, options);

  const text = toSearchText(query);
  if (!text) return getCountries(options);

  const ranked: [Country[], Country[], Country[], Country[]] = [[], [], [], []];
  for (const { country, text: name } of entries) {
    if (country.code.toLowerCase() === text || ALIASES[text] === country.code) {
      ranked[0].push(country);
    } else if (name.startsWith(text)) ranked[1].push(country);
    else if (name.includes(` ${text}`)) ranked[2].push(country);
    else if (name.includes(text)) ranked[3].push(country);
  }
  return ranked.flat();
}

function searchByDialCode(
  dialCode: string,
  entries: readonly SearchEntry[],
  options: CountryLocaleOptions | undefined,
): Country[] {
  const longerCodes = entries
    .map((entry) => entry.country)
    .filter((c) => c.dialCode !== dialCode && c.dialCode.startsWith(dialCode));
  return [...getCountriesByDialCode(dialCode, options), ...longerCodes];
}

function getCodesByDialCode(dialCode: string): readonly CountryCode[] {
  // The digit check also stops keys such as "toString" reaching the object.
  if (!/^\d+$/.test(dialCode)) return [];
  return metadata.country_calling_codes[dialCode] ?? [];
}

function getLocaleData({
  locale = DEFAULT_LOCALE,
}: CountryLocaleOptions = {}): LocaleData {
  const cached = localeCache.get(locale);
  if (cached) return cached;

  const data = createLocaleData(locale);
  if (localeCache.size >= MAX_CACHED_LOCALES) localeCache.clear();
  localeCache.set(locale, data);
  return data;
}

function createLocaleData(locale: string): LocaleData {
  // English is the fallback for locales the runtime has no data for. The runtime
  // would otherwise use its own default locale, which differs between machines.
  const locales = [locale, DEFAULT_LOCALE];
  const names = new Intl.DisplayNames(locales, { type: 'region' });
  const { compare } = new Intl.Collator(locales);

  const countries = getEngineCountries(metadata)
    .map((code): Country =>
      // Frozen because the same objects are returned to every caller.
      Object.freeze({
        code,
        dialCode: getCountryCallingCode(code, metadata),
        name: names.of(code) ?? code,
      }),
    )
    .sort((a, b) => compare(a.name, b.name));

  return {
    byCode: new Map(countries.map((country) => [country.code, country])),
    entries: countries.map((country) => ({ country, text: toSearchText(country.name) })),
  };
}

function toSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
