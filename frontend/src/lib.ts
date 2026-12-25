import type { CSSProperties } from 'react';
import type { Txn } from './api/types';

let currencySymbol = '₹';

/** Set from the table you are sitting at, so one server can bank in ₹, M, $ or anything else. */
export function setCurrency(symbol: string) {
  currencySymbol = symbol && symbol.trim() ? symbol.trim() : '₹';
}

export function currency(): string {
  return currencySymbol;
}

/** Rupees group as lakh and crore (15,00,000); every other currency groups in thousands. */
export function localeFor(symbol: string = currencySymbol): string {
  return symbol === '₹' ? 'en-IN' : 'en-US';
}

/** What goes in front of the digits. "₹" and "$" sit tight against them; letters get a space. */
export function symbolPrefix(symbol: string = currencySymbol): string {
  return /[\p{L}\d.]$/u.test(symbol) ? `${symbol}\u00a0` : symbol;
}

/** ₹1,500, or ₹20,00,000 on a board that plays in lakhs. */
export function money(amount: number, symbol: string = currencySymbol): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '−' : '';
  return `${sign}${symbolPrefix(symbol)}${Math.abs(safe).toLocaleString(localeFor(symbol))}`;
}

/** Lets the stylesheet shrink a long amount to fit one line of a phone. */
export function fitLength(amount: number): CSSProperties {
  return { '--len': money(amount).length } as CSSProperties;
}

export function timeOfDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** A fuller stamp for screen readers, where "09:41" alone is ambiguous. */
export function fullTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Amounts worth one tap, derived from what passing GO pays. A classic board pays 200 and
 * gets 50/100/200/500; a Here & Now board pays 200,000 and gets 50k/100k/200k/500k.
 */
export function quickAmounts(passGo: number): number[] {
  const base = passGo > 0 ? passGo : 200;
  const raw = [base / 4, base / 2, base, base * 2.5];
  const rounded = raw.map((n) => Math.max(1, Math.round(n)));
  return [...new Set(rounded)];
}

/** How a ledger row reads to one particular player: signed amount plus a sentence. */
export function describeTxn(txn: Txn, playerId: string | null): { delta: number; text: string } {
  const outgoing = txn.from.kind === 'PLAYER' && txn.from.playerId === playerId;
  const incoming = txn.to.kind === 'PLAYER' && txn.to.playerId === playerId;
  const delta = outgoing ? -txn.amount : incoming ? txn.amount : 0;
  const base = txn.note && txn.note.trim().length > 0 ? txn.note : reasonLabel(txn.reason);
  const counterparty = outgoing ? txn.to.label : txn.from.label;
  const text =
    playerId && delta !== 0
      ? `${base} · ${outgoing ? 'to' : 'from'} ${counterparty}`
      : `${txn.from.label} → ${txn.to.label} · ${base}`;
  return { delta, text };
}

export function reasonLabel(reason: string): string {
  const map: Record<string, string> = {
    STARTING_CASH: 'Starting cash',
    TRANSFER: 'Transfer',
    RENT: 'Rent',
    PASS_GO: 'Passed GO',
    TAX: 'Tax',
    FEE: 'Fee',
    BONUS: 'Bonus',
    FREE_PARKING_PAYOUT: 'Free Parking',
    REVERSAL: 'Undone',
  };
  return map[reason] ?? reason.toLowerCase().replace(/_/g, ' ');
}
