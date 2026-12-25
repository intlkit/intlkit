import { getCountries } from 'intlkit';
import { describe, expect, it, vi } from 'vitest';
import { type CountryPickerOptions, createCountryPicker } from '../src/index';

function setup(options: Omit<CountryPickerOptions, 'onSelect'> = {}) {
  const onSelect = vi.fn();
  const picker = createCountryPicker({ ...options, onSelect });
  const activeCode = () => {
    const { items, activeIndex } = picker.getState();
    return items[activeIndex]?.code;
  };
  return { picker, onSelect, activeCode };
}

describe('createCountryPicker', () => {
  it('opens with every country and the selected one active', () => {
    const { picker, activeCode } = setup();
    picker.open('IN');
    expect(picker.getState()).toMatchObject({
      isOpen: true,
      query: '',
      preferredCount: 0,
    });
    expect(picker.getState().items).toHaveLength(getCountries().length);
    expect(activeCode()).toBe('IN');
  });

  it('lists preferred countries first and once', () => {
    const { picker, activeCode } = setup({ preferredCountries: ['IN', 'US', 'IN'] });
    picker.open();
    const codes = picker.getState().items.map(({ code }) => code);
    expect(codes.slice(0, 2)).toEqual(['IN', 'US']);
    expect(new Set(codes).size).toBe(codes.length);
    expect(picker.getState().preferredCount).toBe(2);
    expect(activeCode()).toBe('IN');
  });

  it('limits the list and the search to the allowed countries', () => {
    const { picker } = setup({ countries: ['IN', 'GB'], preferredCountries: ['US'] });
    picker.open();
    expect(picker.getState().items.map(({ code }) => code)).toEqual(['IN', 'GB']);
    picker.setQuery('united');
    expect(picker.getState().items.map(({ code }) => code)).toEqual(['GB']);
  });

  it('filters by query and activates the first match', () => {
    const { picker, activeCode } = setup();
    picker.open('IN');
    picker.setQuery('germ');
    expect(activeCode()).toBe('DE');
    picker.setQuery('atlantis');
    expect(picker.getState()).toMatchObject({ items: [], activeIndex: -1 });
    picker.handleKey('ArrowDown');
    expect(picker.getState().activeIndex).toBe(-1);
  });

  it('moves with the keyboard and wraps at both ends', () => {
    const { picker, activeCode } = setup({ countries: ['IN', 'GB', 'US'] });
    picker.open('IN');
    picker.handleKey('ArrowUp');
    expect(activeCode()).toBe('US');
    picker.handleKey('ArrowDown');
    expect(activeCode()).toBe('IN');
    picker.handleKey('PageDown');
    expect(activeCode()).toBe('US');
    picker.handleKey('PageUp');
    expect(activeCode()).toBe('IN');
  });

  it('selects with Enter and closes', () => {
    const { picker, onSelect } = setup();
    picker.open();
    picker.setQuery('india');
    expect(picker.handleKey('Enter')).toBe(true);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: 'IN' }));
    expect(picker.getState().isOpen).toBe(false);
  });

  it('closes with Escape without selecting', () => {
    const { picker, onSelect } = setup();
    picker.open();
    expect(picker.handleKey('Escape')).toBe(true);
    expect(picker.getState().isOpen).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('ignores an index outside the list', () => {
    const { picker, onSelect } = setup({ countries: [] });
    picker.open();
    expect(picker.getState().activeIndex).toBe(-1);
    picker.select(3);
    expect(onSelect).not.toHaveBeenCalled();
    expect(picker.getState().isOpen).toBe(true);
  });

  it('leaves other keys to the browser', () => {
    const { picker } = setup();
    expect(picker.handleKey('ArrowDown')).toBe(false);
    picker.open();
    expect(picker.handleKey('a')).toBe(false);
  });
});
