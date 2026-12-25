import { useRef, useState, type PointerEvent } from 'react';
import type { Token } from '../money';
import { toNotes } from '../money';
import { Cash } from './BankNote';
import { Counter } from '../reactbits';
import { currency, localeFor, money, symbolPrefix } from '../lib';

/** A balance whose digits roll when it changes. */
export function Amount({ value, className }: { value: number; className?: string }) {
  return (
    <Counter
      className={className}
      value={value}
      prefix={symbolPrefix()}
      locale={localeFor()}
      fontSize="inherit"
      fontWeight="inherit"
      textColor="inherit"
      gap={0}
      padding={0}
      duration={0.7}
      intro={false}
    />
  );
}

/** What an amount looks like as cash in the hand: one pile per denomination. */
export function CashPiles({ amount, tokens, empty, symbol = currency() }: { amount: number; tokens: Token[]; empty: string; symbol?: string }) {
  const piles = toNotes(amount, tokens);
  if (piles.length === 0) return <p className="muted small">{empty}</p>;
  return (
    <ul className="piles">
      {piles.map(({ note, count }) => (
        <li key={note.value} className={note.coin ? 'pile is-coin' : 'pile'}>
          <Stack token={note} count={count} symbol={symbol} />
          <span className="pile-count">
            <span className="sr-only">{`${count} ${note.coin ? 'coins' : 'notes'} of ${money(note.value, symbol)}`}</span>
            <span aria-hidden="true">× {count.toLocaleString(localeFor())}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Stack({ token, count, symbol }: { token: Token; count: number; symbol?: string }) {
  const layers = Math.min(count, 4);
  return (
    <span className="stack" style={{ '--layers': layers - 1 } as React.CSSProperties}>
      {Array.from({ length: layers }, (_, i) => (
        <span key={i} className="stack-layer" style={{ '--i': i } as React.CSSProperties}>
          <Cash token={token} symbol={symbol} decorative />
        </span>
      ))}
    </span>
  );
}

const FLICK = 36;

/** One note in the tray. Flick it up to hand it over, or just tap it. */
function TrayNote({ token, disabled, onAdd }: { token: Token; disabled: boolean; onAdd: () => void }) {
  const start = useRef<number | null>(null);
  const flicked = useRef(false);
  const [lift, setLift] = useState(0);

  const end = (e: PointerEvent) => {
    if (start.current === null) return;
    const travelled = start.current - e.clientY;
    start.current = null;
    setLift(0);
    if (e.type === 'pointerup' && travelled > FLICK) {
      flicked.current = true;
      onAdd();
    }
  };

  return (
    <button
      type="button"
      className={`tray-note ${token.coin ? 'is-coin' : ''}`}
      disabled={disabled}
      aria-label={`Add a ${money(token.value)} ${token.coin ? 'coin' : 'note'}`}
      style={lift ? { zIndex: 2 } : undefined}
      onPointerDown={(e) => {
        start.current = e.clientY;
        flicked.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current !== null) setLift(Math.max(0, Math.min(110, start.current - e.clientY)));
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={() => {
        // A flick ends in a click too; it has already been counted.
        if (flicked.current) flicked.current = false;
        else onAdd();
      }}
    >
      {/* Only the artwork travels. The button stays put, so a quick second tap still lands on it. */}
      <span className="tray-art" style={lift ? { transform: `translateY(${-lift}px)`, transition: 'none' } : undefined}>
        <Cash token={token} decorative />
      </span>
    </button>
  );
}

/** Pay the way you would with real cash: put notes on the table until it adds up. */
export function NoteTray({
  tokens,
  picked,
  limit,
  onAdd,
  onRemove,
}: {
  tokens: Token[];
  picked: { note: Token; count: number }[];
  /** How much more can be added before the wallet runs out. */
  limit: number;
  onAdd: (token: Token) => void;
  onRemove: (token: Token) => void;
}) {
  return (
    <>
      <div className="handover">
        {picked.length === 0 ? (
          <p className="muted small">Swipe a note up, or tap it</p>
        ) : (
          <ul className="piles tight">
            {picked.map(({ note, count }) => (
              <li key={note.value} className={note.coin ? 'pile is-coin' : 'pile'}>
                <button
                  type="button"
                  className="pile-btn"
                  aria-label={`Take back one ${money(note.value)}, ${count} on the table`}
                  onClick={() => onRemove(note)}
                >
                  <Stack token={note} count={count} />
                  <span className="pile-count" aria-hidden="true">
                    × {count.toLocaleString(localeFor())}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="tray" role="group" aria-label="Your notes and coins">
        {tokens.map((token) => (
          <TrayNote key={token.value} token={token} disabled={token.value > limit} onAdd={() => onAdd(token)} />
        ))}
      </div>
    </>
  );
}
