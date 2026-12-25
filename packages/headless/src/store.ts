export type Listener<State> = (state: State) => void;

export interface Store<State> {
  getState: () => State;
  setState: (next: State) => void;
  subscribe: (listener: Listener<State>) => () => void;
  destroy: () => void;
}

/** Holds a flat, immutable state object and reports changes to it. */
export function createStore<State extends object>(initial: State): Store<State> {
  let state = initial;
  const listeners = new Set<Listener<State>>();
  return {
    getState: () => state,
    setState(next) {
      const keys = Object.keys(next) as (keyof State)[];
      // Keeping the old object lets React skip the render.
      if (keys.every((key) => Object.is(next[key], state[key]))) return;
      state = next;
      for (const listener of [...listeners]) listener(state);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy() {
      listeners.clear();
    },
  };
}
