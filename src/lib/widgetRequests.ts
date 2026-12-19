/** Invalidates asynchronous answers on a new query, dismissal or unmount. */
export function requestGate() {
  let generation = 0;
  return { next: () => ++generation, current: (id: number) => id === generation };
}

/** Synchronous lock: React state alone cannot guard two clicks in the same render. */
export function singleFlight() {
  let busy = false;
  return async (action: () => Promise<void>) => {
    if (busy) return;
    busy = true;
    try { await action(); } finally { busy = false; }
  };
}

/** A shared snapshot keeps every mounted control disabled during a native operation. */
export function sharedFlight() {
  let key: string | null = null;
  const listeners = new Set<() => void>();
  const flight = singleFlight();
  const notify = () => { for (const listener of listeners) listener(); };
  return {
    snapshot: () => key,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    run: (name: string, action: () => Promise<void>) => flight(async () => {
      key = name;
      notify();
      try { await action(); } finally { key = null; notify(); }
    }),
  };
}
