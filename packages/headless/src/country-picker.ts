import {
  type Country,
  type CountryCode,
  getCountries,
  getCountryByCode,
  searchCountries,
} from 'intlkit';
import { createStore, type Listener } from './store';

const PAGE_SIZE = 10;

export interface CountryPickerOptions {
  /** Called when the user chooses a country, after the list has closed. */
  readonly onSelect: (country: Country) => void;
  /** Limits the list. Defaults to every country. */
  readonly countries?: readonly CountryCode[] | undefined;
  /** Countries shown first, in this order. */
  readonly preferredCountries?: readonly CountryCode[] | undefined;
  /** Locale for country names. Defaults to `'en'`. */
  readonly locale?: string | undefined;
}

export interface CountryPickerState {
  readonly isOpen: boolean;
  readonly query: string;
  /** Countries that match the query. Preferred countries come first without a query. */
  readonly items: readonly Country[];
  /** Number of preferred countries at the start of `items`. */
  readonly preferredCount: number;
  /** Index of the item that Enter selects. `-1` when nothing matches. */
  readonly activeIndex: number;
}

export interface CountryPickerController {
  getState: () => CountryPickerState;
  subscribe: (listener: Listener<CountryPickerState>) => () => void;
  /** Opens the list with an empty query and the given country active. */
  open: (selected?: CountryCode) => void;
  close: () => void;
  setQuery: (query: string) => void;
  setActiveIndex: (index: number) => void;
  /** Selects the item at the index and closes the list. */
  select: (index: number) => void;
  /**
   * Handles a `KeyboardEvent.key` from the search box. Returns `true` when the key was
   * used, so the caller can prevent the browser's own action.
   */
  handleKey: (key: string) => boolean;
  destroy: () => void;
}

export function createCountryPicker(
  options: CountryPickerOptions,
): CountryPickerController {
  const { locale, onSelect } = options;
  const allowed = options.countries && new Set(options.countries);
  const isAllowed = ({ code }: Country) => !allowed || allowed.has(code);

  const store = createStore<CountryPickerState>({
    isOpen: false,
    query: '',
    items: [],
    preferredCount: 0,
    activeIndex: -1,
  });

  function findItems(
    query: string,
  ): Pick<CountryPickerState, 'items' | 'preferredCount'> {
    if (query.trim()) {
      const items = searchCountries(query, { locale }).filter(isAllowed);
      return { items, preferredCount: 0 };
    }
    const preferred = [...new Set(options.preferredCountries)]
      .flatMap((code) => getCountryByCode(code, { locale }) ?? [])
      .filter(isAllowed);
    const others = getCountries({ locale }).filter(
      (country) => isAllowed(country) && !preferred.includes(country),
    );
    return { items: [...preferred, ...others], preferredCount: preferred.length };
  }

  function setActiveIndex(index: number) {
    const state = store.getState();
    const last = state.items.length - 1;
    store.setState({
      ...state,
      activeIndex: last < 0 ? -1 : Math.min(Math.max(index, 0), last),
    });
  }

  function close() {
    store.setState({ ...store.getState(), isOpen: false });
  }

  function select(index: number) {
    const country = store.getState().items[index];
    if (!country) return;
    close();
    onSelect(country);
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    destroy: store.destroy,
    close,
    select,
    setActiveIndex,
    open(selected) {
      const found = findItems('');
      const selectedIndex = found.items.findIndex(({ code }) => code === selected);
      const firstIndex = found.items.length > 0 ? 0 : -1;
      store.setState({
        ...found,
        isOpen: true,
        query: '',
        activeIndex: selectedIndex === -1 ? firstIndex : selectedIndex,
      });
    },
    setQuery(query) {
      const found = findItems(query);
      const activeIndex = found.items.length > 0 ? 0 : -1;
      store.setState({ ...store.getState(), ...found, query, activeIndex });
    },
    handleKey(key) {
      const { isOpen, items, activeIndex } = store.getState();
      if (!isOpen) return false;
      switch (key) {
        case 'ArrowDown':
          setActiveIndex(activeIndex + 1 >= items.length ? 0 : activeIndex + 1);
          return true;
        case 'ArrowUp':
          setActiveIndex(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
          return true;
        case 'PageDown':
          setActiveIndex(activeIndex + PAGE_SIZE);
          return true;
        case 'PageUp':
          setActiveIndex(activeIndex - PAGE_SIZE);
          return true;
        case 'Enter':
          select(activeIndex);
          return true;
        case 'Escape':
          close();
          return true;
        default:
          return false;
      }
    },
  };
}
