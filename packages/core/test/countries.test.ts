import { describe, expect, it } from 'vitest';
import {
  type Country,
  getCountries,
  getCountriesByDialCode,
  getCountryByCode,
  getCountryName,
  getDialCode,
  searchCountries,
} from '../src/index';

const codes = (countries: Country[]) => countries.map((country) => country.code);

describe('getCountries', () => {
  it('returns complete, unique entries', () => {
    const countries = getCountries();
    expect(countries.length).toBeGreaterThan(240);
    expect(new Set(codes(countries)).size).toBe(countries.length);
    for (const { code, dialCode, name } of countries) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(dialCode).toMatch(/^[1-9]\d{0,2}$/);
      // A name equal to the code means the runtime has no name for it.
      expect(name).not.toBe(code);
    }
  });

  it('sorts by name in the requested locale', () => {
    const names = getCountries({ locale: 'sv' }).map((country) => country.name);
    expect(names).toEqual([...names].sort(new Intl.Collator('sv').compare));
    // Swedish sorts Å and Ö after Z.
    expect(names.indexOf('Österrike')).toBeGreaterThan(names.indexOf('Zambia'));
  });

  it('protects later callers from changes to a result', () => {
    const first = getCountries();
    const { length } = first;
    first.pop();
    expect(getCountries()).toHaveLength(length);
    expect(Object.isFrozen(first[0])).toBe(true);
  });

  it('throws a RangeError for a malformed locale', () => {
    expect(() => getCountries({ locale: 'not_a_locale' })).toThrow(RangeError);
  });

  it('returns correct names after many locales have been requested', () => {
    for (let i = 0; i < 26; i++) {
      getCountries({ locale: `en-x-${String.fromCharCode(97 + i)}` });
    }
    expect(getCountryName('DE', { locale: 'fr' })).toBe('Allemagne');
    expect(getCountryName('DE')).toBe('Germany');
  });
});

describe('country lookups', () => {
  it('finds a country by code, ignoring case', () => {
    const india = { code: 'IN', dialCode: '91', name: 'India' };
    expect(getCountryByCode('IN')).toEqual(india);
    expect(getCountryByCode('in')).toEqual(india);
  });

  it('localises names', () => {
    expect(getCountryName('DE')).toBe('Germany');
    expect(getCountryName('DE', { locale: 'de' })).toBe('Deutschland');
    expect(getCountryName('IN', { locale: 'hi' })).toBe('भारत');
  });

  it('falls back to English for a locale without data', () => {
    expect(getCountryName('DE', { locale: 'zxx' })).toBe('Germany');
  });

  it.each(['ZZ', '', 'IND', 'toString', '__proto__'])('has no country for %j', (code) => {
    expect(getCountryByCode(code)).toBeUndefined();
    expect(getCountryName(code)).toBeUndefined();
    expect(getDialCode(code)).toBeUndefined();
  });

  it('returns dial codes as digits', () => {
    expect(getDialCode('IN')).toBe('91');
    expect(getDialCode('gb')).toBe('44');
  });
});

describe('getCountriesByDialCode', () => {
  it('returns every country sharing the code, main country first', () => {
    expect(codes(getCountriesByDialCode('44'))).toEqual(['GB', 'GG', 'IM', 'JE']);
    expect(codes(getCountriesByDialCode('7'))).toEqual(['RU', 'KZ']);

    const nanp = codes(getCountriesByDialCode('1'));
    expect(nanp[0]).toBe('US');
    expect(nanp).toEqual(expect.arrayContaining(['CA', 'JM', 'PR']));
  });

  it('accepts a leading plus', () => {
    expect(codes(getCountriesByDialCode('+91'))).toEqual(['IN']);
  });

  it.each(['', '999', '800', 'toString'])('returns no countries for %j', (dialCode) => {
    expect(getCountriesByDialCode(dialCode)).toEqual([]);
  });

  it('agrees with getDialCode for every country', () => {
    for (const { code, dialCode } of getCountries()) {
      expect(getDialCode(code)).toBe(dialCode);
      expect(codes(getCountriesByDialCode(dialCode))).toContain(code);
    }
  });
});

describe('searchCountries', () => {
  it('returns every country for an empty query', () => {
    expect(searchCountries('  ')).toEqual(getCountries());
  });

  it('puts an exact code match first, then names starting with the query', () => {
    // IN is India's code. Indonesia only starts with the same letters.
    expect(codes(searchCountries('in')).slice(0, 2)).toEqual(['IN', 'ID']);
  });

  it('matches a later word in the name', () => {
    expect(codes(searchCountries('zealand'))).toEqual(['NZ']);
  });

  it('ranks the start of a word above the middle of a word', () => {
    const result = codes(searchCountries('land'));
    expect(result.indexOf('AX')).toBeLessThan(result.indexOf('FI'));
  });

  it.each([
    ['cote d’ivoire', 'CI'],
    ["Cote d'Ivoire", 'CI'],
    ['REUNION', 'RE'],
    ['curacao', 'CW'],
  ])('ignores case, accents and punctuation: %s', (query, code) => {
    expect(codes(searchCountries(query))).toEqual([code]);
  });

  it.each([
    ['uk', 'GB'],
    ['USA', 'US'],
    ['uae', 'AE'],
  ])('knows the abbreviation %s', (query, code) => {
    expect(codes(searchCountries(query))[0]).toBe(code);
  });

  it('matches calling codes, exact matches first', () => {
    expect(codes(searchCountries('+44'))).toEqual(['GB', 'GG', 'IM', 'JE']);
    const results = searchCountries('9');
    expect(results.length).toBeGreaterThan(10);
    expect(results.every((country) => country.dialCode.startsWith('9'))).toBe(true);
    expect(searchCountries('1')[0]?.code).toBe('US');
  });

  it('searches localised names', () => {
    expect(codes(searchCountries('deutsch', { locale: 'de' }))).toEqual(['DE']);
    expect(codes(searchCountries('भारत', { locale: 'hi' }))).toContain('IN');
  });

  it('handles a very long query in linear time', () => {
    const query = `${' '.repeat(100_000)}x`;
    const start = Date.now();
    searchCountries(query);
    // A regular expression that backtracks takes several seconds here.
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('returns nothing for an unknown name', () => {
    expect(searchCountries('atlantis')).toEqual([]);
  });
});
