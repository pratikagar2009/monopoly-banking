import { useState } from 'react';
import { Amount, NoteTray } from '../../components/Cash';
import { Icon } from '../../components/Icons';
import { ClickSpark } from '../../reactbits';
import { api } from '../../api/client';
import type { GameState, Player } from '../../api/types';
import { useAction } from '../../hooks/useAction';
import { fitLength, money, quickAmounts } from '../../lib';
import { toNotes, type Token } from '../../money';
import { PayeePicker } from './PayeePicker';
import { ReceivePanel } from './ReceivePanel';

export type PayStart = 'choose' | 'scan' | 'receive';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];
const MAX_DIGITS = 9;

export function PayTab({
  start,
  me,
  state: { game, players },
  tokens,
  onPaid,
}: {
  start: PayStart;
  me: Player;
  state: GameState;
  tokens: Token[];
  onPaid: (next: GameState) => void;
}) {
  const { busy, run } = useAction();
  const others = players.filter((p) => p.id !== me.id);
  const [receiving, setReceiving] = useState(start === 'receive');
  const [scanFirst, setScanFirst] = useState(start === 'scan');
  const [target, setTarget] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  /** Notes put down one by one. Null once the amount was typed, when the fewest notes are shown instead. */
  const [laid, setLaid] = useState<Record<number, number> | null>(null);
  const [mode, setMode] = useState<'notes' | 'keypad'>(tokens.length > 0 ? 'notes' : 'keypad');
  const [note, setNote] = useState('');

  const targetLabel =
    target === 'BANK'
      ? 'The Bank'
      : target === 'FREE_PARKING'
        ? 'Free Parking'
        : (others.find((p) => p.id === target)?.name ?? '');

  const value = Number(amount);
  const affordable = value <= me.balance;
  const valid = Number.isFinite(value) && value > 0 && affordable;

  const picked = laid
    ? tokens.filter((t) => laid[t.value]).map((note) => ({ note, count: laid[note.value] }))
    : toNotes(value, tokens);

  function lay(token: Token, by: 1 | -1) {
    if (by === 1 && value + token.value > me.balance) return;
    const next = Object.fromEntries(picked.map(({ note, count }) => [note.value, count]));
    next[token.value] = Math.max(0, (next[token.value] ?? 0) + by);
    // Change left over from a typed amount may not be a tray note, so total the pile itself.
    const known = new Set(tokens.map((t) => t.value));
    setLaid(Object.keys(next).every((v) => known.has(Number(v))) ? next : null);
    setAmount(String(value + by * token.value));
  }

  function type(next: string) {
    setLaid(null);
    setAmount(next);
  }

  function press(key: string) {
    setLaid(null);
    setAmount((current) => {
      if (key === 'del') return current.slice(0, -1);
      const next = `${current}${key}`.replace(/^0+(?=\d)/, '');
      return next.length > MAX_DIGITS ? current : next;
    });
  }

  async function pay() {
    if (!target || !valid) return;
    const next = await run(
      () =>
        api.transfer(game.code, {
          from: me.id,
          to: target,
          amount: value,
          reason: note.toLowerCase().includes('rent') ? 'RENT' : 'TRANSFER',
          note: note || undefined,
        }),
      `Sent ${money(value)} to ${targetLabel}.`,
    );
    if (next) onPaid(next);
  }

  if (receiving) return <ReceivePanel payCode={me.payCode} onPayInstead={() => setReceiving(false)} />;
  if (!target) {
    return (
      <PayeePicker
        game={game}
        others={others}
        startScanning={scanFirst}
        onPick={(picked) => {
          setTarget(picked);
          setScanFirst(false); // going back should not switch the camera on again
        }}
      />
    );
  }

  return (
    <form
      className="col composing fade-in"
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
    >
      <div className="pay-head">
        <button className="btn quiet icon" type="button" onClick={() => setTarget(null)} aria-label="Choose someone else">
          <Icon name="back" />
        </button>
        <h2>Pay {targetLabel}</h2>
        {tokens.length > 0 && (
          <div className="segmented" role="group" aria-label="How to enter the amount">
            <button type="button" aria-pressed={mode === 'notes'} onClick={() => setMode('notes')}>
              Notes
            </button>
            <button type="button" aria-pressed={mode === 'keypad'} onClick={() => setMode('keypad')}>
              Keypad
            </button>
          </div>
        )}
      </div>

      <div className={`amount-display ${affordable ? '' : 'over'}`} style={fitLength(value)} aria-hidden="true">
        <Amount value={value} />
      </div>
      <p className="center muted small" role="status">
        {affordable ? `${money(me.balance - value)} left in your wallet` : `You only have ${money(me.balance)}`}
      </p>

      {mode === 'notes' ? (
        <NoteTray
          tokens={tokens}
          picked={picked}
          limit={me.balance - value}
          onAdd={(t) => lay(t, 1)}
          onRemove={(t) => lay(t, -1)}
        />
      ) : (
        <>
          <label className="sr-only" htmlFor="pay-amount">
            Amount to pay {targetLabel}
          </label>
          <input
            id="pay-amount"
            className="sr-only"
            inputMode="numeric"
            value={amount}
            onChange={(e) => type(e.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS))}
          />
          <div className="row wrap center-row">
            {quickAmounts(game.passGoAmount).map((quick) => (
              <button key={quick} className="chip" type="button" onClick={() => type(String(quick))}>
                {money(quick)}
              </button>
            ))}
          </div>
          <div className="keypad">
            {KEYS.map((key) => (
              <button key={key} type="button" onClick={() => press(key)}>
                {key}
              </button>
            ))}
            <button type="button" onClick={() => press('del')} aria-label="Delete the last digit">
              <Icon name="erase" size={24} />
            </button>
          </div>
        </>
      )}

      <label className="field">
        What’s it for? (optional)
        <input
          className="input"
          placeholder="Rent on Mumbai"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={80}
        />
      </label>

      <ClickSpark sparkColor={['#f6bc45', '#7fd0e8', '#c6b8e6']} sparkCount={14} sparkRadius={34} disabled={!valid}>
        <button className="btn wide big" type="submit" disabled={busy || !valid}>
          {busy ? 'Sending…' : value > 0 ? `Pay ${money(value)}` : 'Pay'}
        </button>
      </ClickSpark>
    </form>
  );
}
