import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api/client';
import type { Denomination, MoneySet } from './api/types';

/**
 * The money the server deals in. These are only the defaults a new table opens with —
 * a table that is already running carries its own symbol and amounts.
 *
 * This provider never blocks rendering. It used to hold the whole app behind a spinner
 * until /api/money answered, so a slow or sleeping API meant a screen with nothing on it.
 */
const FALLBACK: MoneySet = {
  id: 'fallback',
  name: 'Monopoly Pay',
  note: '',
  symbol: 'M',
  startingCash: 1500,
  passGo: 200,
  bankFloat: 15140,
  denominations: [],
};

const MoneyContext = createContext<MoneySet>(FALLBACK);

export function MoneyProvider({ children }: { children: ReactNode }) {
  const [money, setMoney] = useState<MoneySet>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    api
      .money()
      .then((loaded) => {
        if (!cancelled && loaded) setMoney(loaded);
      })
      .catch(() => {
        /* the defaults above are good enough to play with */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <MoneyContext.Provider value={money}>{children}</MoneyContext.Provider>;
}

export function useMoney(): MoneySet {
  return useContext(MoneyContext);
}

/** Break an amount into the fewest notes the box can actually pay it with. */
export function toNotes(amount: number, denominations: Denomination[]): { note: Denomination; count: number }[] {
  let left = Math.max(0, Math.round(amount));
  const out: { note: Denomination; count: number }[] = [];
  for (const note of [...denominations].sort((a, b) => b.value - a.value)) {
    if (note.value <= 0) continue;
    const count = Math.floor(left / note.value);
    if (count > 0) {
      out.push({ note, count });
      left -= count * note.value;
    }
  }
  return out;
}
