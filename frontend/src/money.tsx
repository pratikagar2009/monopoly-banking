import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
  name: 'Khel Rupee',
  note: '',
  symbol: '₹',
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

/** A note or coin as one particular table uses it. */
export interface Token extends Denomination {
  /** The number printed on it: 500 on both a ₹500 note and a ₹5,00,000 one. */
  face: number;
  /** 1 on an ordinary board, 1000 on a board that plays in lakhs. */
  unit: number;
  coin: boolean;
}

/**
 * The notes worth offering at this table. A Here & Now board pays 2,00,000 for passing GO,
 * where a ₹500 note is small change, so there the same designs are issued in thousands.
 */
export function tokensFor(denominations: Denomination[], passGo: number): Token[] {
  const unit = passGo >= 20_000 ? 1000 : 1;
  return [...denominations]
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((d) => ({ ...d, face: d.value, unit, value: d.value * unit, coin: d.value < 10 }));
}

/** The notes for the table you are sitting at. */
export function useTokens(passGo: number): Token[] {
  const { denominations } = useMoney();
  return useMemo(() => tokensFor(denominations, passGo), [denominations, passGo]);
}

/** Break an amount into the fewest notes and coins that make it. */
export function toNotes(amount: number, tokens: Token[]): { note: Token; count: number }[] {
  // Thousand-unit tables can still owe an odd ₹250, so the ordinary set covers what is left.
  const change = tokens.filter((t) => t.unit > 1).map((t) => ({ ...t, unit: 1, value: t.face }));
  let left = Math.max(0, Math.round(amount));
  const out: { note: Token; count: number }[] = [];
  for (const note of [...tokens, ...change].sort((a, b) => b.value - a.value)) {
    const count = Math.floor(left / note.value);
    if (count > 0 && !out.some((o) => o.note.value === note.value)) {
      out.push({ note, count });
      left -= count * note.value;
    }
  }
  return out;
}
