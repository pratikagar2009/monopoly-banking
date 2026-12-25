import { useState } from 'react';
import { Modal } from '../../components/Modal';
import type { Player } from '../../api/types';
import { money, quickAmounts } from '../../lib';

export type Direction = 'PAY' | 'CHARGE';

/** Money between the bank and one player, either way. */
export function BankMoney({
  player,
  direction: initialDirection,
  passGo,
  busy,
  onClose,
  onSubmit,
}: {
  player: Player;
  direction: Direction;
  passGo: number;
  busy: boolean;
  onClose: () => void;
  onSubmit: (direction: Direction, amount: number, note: string) => void;
}) {
  const [direction, setDirection] = useState<Direction>(initialDirection);
  const [amount, setAmount] = useState(String(passGo));
  const [note, setNote] = useState('');
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  return (
    <Modal title={direction === 'PAY' ? `Pay ${player.name}` : `Charge ${player.name}`} onClose={onClose}>
      <form
        className="col"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(direction, value, note);
        }}
      >
        <div className="segmented wide" role="group" aria-label="Which way the money goes">
          <button type="button" aria-pressed={direction === 'PAY'} onClick={() => setDirection('PAY')}>
            Bank pays
          </button>
          <button type="button" aria-pressed={direction === 'CHARGE'} onClick={() => setDirection('CHARGE')}>
            {player.name} pays
          </button>
        </div>

        <label className="field">
          Amount
          <input
            className="input"
            type="number"
            min={1}
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={amount !== '' && !valid}
          />
        </label>

        <div className="row wrap">
          {quickAmounts(passGo).map((quick) => (
            <button key={quick} className="chip" type="button" onClick={() => setAmount(String(quick))}>
              {money(quick)}
            </button>
          ))}
        </div>

        <label className="field">
          What for? (optional)
          <input
            className="input"
            placeholder="Income tax"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={80}
          />
        </label>

        <button className="btn wide" type="submit" disabled={busy || !valid}>
          {direction === 'PAY' ? `Pay ${money(value || 0)} to ${player.name}` : `Take ${money(value || 0)} from ${player.name}`}
        </button>
      </form>
    </Modal>
  );
}
