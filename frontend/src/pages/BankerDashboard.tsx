import { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toaster';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { GameHook } from '../hooks/useGame';
import type { Player } from '../api/types';
import { describeTxn, fullTime, money, quickAmounts, timeOfDay } from '../lib';

interface Props {
  game: GameHook;
  onSwitchView: () => void;
}

type MoneyModal = { player: Player; direction: 'PAY' | 'CHARGE' };

export function BankerDashboard({ game, onSwitchView }: Props) {
  const { notify } = useToast();
  const { user } = useAuth();
  const state = game.state!;
  const code = state.game.code;
  const ended = state.game.status === 'ENDED';

  const [moneyModal, setMoneyModal] = useState<MoneyModal | null>(null);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  const tableTotal = useMemo(
    () => state.players.reduce((sum, p) => sum + p.balance, 0) + state.game.bankBalance + state.game.freeParkingPot,
    [state.players, state.game.bankBalance, state.game.freeParkingPot],
  );
  const latest = state.transactions[0];

  async function run<T>(action: Promise<T>, success?: string) {
    setBusy(true);
    try {
      const result = await action;
      if (success) notify(success);
      return result;
    } catch (e) {
      notify(e instanceof Error ? e.message : 'That did not go through.', 'error');
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AppBar
        right={
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="chip" title="Room code — players type this to join">
              <span className="sr-only">Room code </span>
              {code}
            </span>
            <span className={`chip ${game.live ? 'live' : 'offline'}`}>
              <span aria-hidden="true">{game.live ? '●' : '○'}</span>
              {game.live ? 'live' : 'offline'}
            </span>
            <button className="btn ghost sm" type="button" onClick={onSwitchView}>
              My wallet
            </button>
          </div>
        }
      />

      <main id="main" className="dash-main">
        <h1 className="sr-only">Banker’s table, room {code}</h1>
        <div className="dash-top">
          <div className="vault">
            <span className="eyebrow">Bank vault</span>
            <span className="amt">{money(state.game.bankBalance)}</span>
            {state.game.freeParkingRule && (
              <button
                className="chip"
                type="button"
                disabled={busy || ended || state.game.freeParkingPot <= 0}
                onClick={() => setPayoutOpen(true)}
              >
                Free Parking {money(state.game.freeParkingPot)}
              </button>
            )}
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {ended && <span className="chip">game over</span>}
            <span className="chip" title="Every note in play, wherever it is sitting">
              table total {money(tableTotal)}
            </span>
            <button className="btn ghost sm" type="button" disabled={busy || ended} onClick={() => setConfirmEnd(true)}>
              End game
            </button>
          </div>
        </div>

        {/* What just happened, announced once for screen readers. */}
        <p className="sr-only" role="status" aria-live="polite">
          {latest ? `${describeTxn(latest, null).text}, ${money(latest.amount)}` : 'Nothing has moved yet.'}
        </p>

        <h2 className="sr-only">Players at this table</h2>
        <div className="player-cols">
          {state.players.map((player) => {
            const isMe = player.userId === user?.id;
            return (
              <section
                key={player.id}
                className={`pcol ${isMe ? 'me' : ''} ${player.bankrupt ? 'bankrupt' : ''}`}
                aria-label={`${player.name}, ${money(player.balance)}`}
              >
                <div className="pcol-hd">
                  <div className="row">
                    <span className="tok" aria-hidden="true">
                      {player.tokenEmoji}
                    </span>
                    <span
                      className="grow"
                      style={{ fontWeight: 600, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {player.name}
                      {isMe && <span className="eyebrow"> · you</span>}
                    </span>
                    {player.banker && <span className="eyebrow">banker</span>}
                  </div>

                  <div className="bal">{money(player.balance)}</div>
                  {player.bankrupt && <span className="eyebrow">bankrupt</span>}

                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <button
                      className="btn ghost sm"
                      type="button"
                      disabled={busy || ended}
                      onClick={async () => {
                        const next = await run(api.passGo(code, player.id), `${player.name} passed GO`);
                        if (next) game.setState(next);
                      }}
                    >
                      GO +{money(state.game.passGoAmount)}
                    </button>
                    <button
                      className="btn ghost sm"
                      type="button"
                      disabled={busy || ended}
                      onClick={() => setMoneyModal({ player, direction: 'PAY' })}
                    >
                      Pay
                    </button>
                    <button
                      className="btn ghost sm"
                      type="button"
                      disabled={busy || ended}
                      onClick={() => setMoneyModal({ player, direction: 'CHARGE' })}
                    >
                      Charge
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        <h2 className="sr-only">Ledger</h2>
        <ul className="feed">
          {state.transactions.length === 0 && <li className="feed-row muted">Nothing has moved yet.</li>}
          {state.transactions.map((txn) => {
            const { text } = describeTxn(txn, null);
            return (
              <li key={txn.id} className={`feed-row ${txn.reversed ? 'reversed' : ''}`}>
                <span className="t">
                  <span className="sr-only">{fullTime(txn.createdAt)}</span>
                  <span aria-hidden="true">{timeOfDay(txn.createdAt)}</span>
                </span>
                <span className="grow">{text}</span>
                <span className="money">{money(txn.amount)}</span>
                {!txn.reversed && txn.reason !== 'REVERSAL' && (
                  <button
                    className="btn ghost sm"
                    type="button"
                    disabled={busy || ended}
                    aria-label={`Undo: ${text}, ${money(txn.amount)}`}
                    onClick={async () => {
                      const next = await run(api.undo(code, txn.id), 'Undone.');
                      if (next) game.setState(next);
                    }}
                  >
                    Undo
                  </button>
                )}
                {txn.reversed && <span className="eyebrow">undone</span>}
              </li>
            );
          })}
        </ul>
      </main>

      {moneyModal && (
        <BankMoney
          player={moneyModal.player}
          direction={moneyModal.direction}
          passGo={state.game.passGoAmount}
          busy={busy}
          onClose={() => setMoneyModal(null)}
          onSubmit={async (direction, amount, note) => {
            const next = await run(
              api.transfer(code, {
                from: direction === 'PAY' ? 'BANK' : moneyModal.player.id,
                // With the house rule on, fines and taxes pile up on Free Parking instead of returning to the bank.
                to: direction === 'PAY' ? moneyModal.player.id : state.game.freeParkingRule ? 'FREE_PARKING' : 'BANK',
                amount,
                reason: direction === 'PAY' ? 'BONUS' : 'FEE',
                note,
              }),
              direction === 'PAY' ? `Bank paid ${moneyModal.player.name}` : `${moneyModal.player.name} paid the bank`,
            );
            if (next) {
              game.setState(next);
              setMoneyModal(null);
            }
          }}
        />
      )}

      {payoutOpen && (
        <Modal title="Pay out the Free Parking pot" onClose={() => setPayoutOpen(false)}>
          <div className="col">
            <p className="muted" style={{ fontSize: 14 }}>
              {money(state.game.freeParkingPot)} is waiting. Who landed on it?
            </p>
            {state.players.map((player) => (
              <button
                key={player.id}
                className="payee"
                type="button"
                disabled={busy}
                onClick={async () => {
                  const next = await run(api.collectFreeParking(code, player.id), `${player.name} collected the pot`);
                  if (next) {
                    game.setState(next);
                    setPayoutOpen(false);
                  }
                }}
              >
                <span className="tok" aria-hidden="true">
                  {player.tokenEmoji}
                </span>
                <span className="grow" style={{ fontWeight: 600 }}>
                  {player.name}
                </span>
                <span className="money">{money(player.balance)}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {confirmEnd && (
        <Modal title="End this game?" onClose={() => setConfirmEnd(false)}>
          <div className="col">
            <p className="muted" style={{ fontSize: 14 }}>
              Balances stay readable for everyone, but no more money can move. This cannot be undone.
            </p>
            <div className="split">
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={async () => {
                  const next = await run(api.endGame(code), 'Game ended.');
                  if (next) {
                    game.setState(next);
                    setConfirmEnd(false);
                  }
                }}
              >
                End the game
              </button>
              <button className="btn ghost" type="button" onClick={() => setConfirmEnd(false)}>
                Keep playing
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

// --------------------------------------------------------------- bank ⇄ player

function BankMoney({
  player,
  direction: initialDirection,
  passGo,
  busy,
  onClose,
  onSubmit,
}: {
  player: Player;
  direction: 'PAY' | 'CHARGE';
  passGo: number;
  busy: boolean;
  onClose: () => void;
  onSubmit: (direction: 'PAY' | 'CHARGE', amount: number, note: string) => void;
}) {
  const [direction, setDirection] = useState<'PAY' | 'CHARGE'>(initialDirection);
  const [amount, setAmount] = useState(String(passGo));
  const [note, setNote] = useState('');
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  return (
    <Modal title={`Bank ⇄ ${player.name}`} onClose={onClose}>
      <form
        className="col"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(direction, value, note);
        }}
      >
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend className="eyebrow" style={{ marginBottom: 6 }}>
            Which way?
          </legend>
          <div className="split">
            <button
              className={`btn ${direction === 'PAY' ? '' : 'ghost'}`}
              type="button"
              aria-pressed={direction === 'PAY'}
              onClick={() => setDirection('PAY')}
            >
              Bank pays
            </button>
            <button
              className={`btn ${direction === 'CHARGE' ? '' : 'ghost'}`}
              type="button"
              aria-pressed={direction === 'CHARGE'}
              onClick={() => setDirection('CHARGE')}
            >
              Player pays
            </button>
          </div>
        </fieldset>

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

        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {quickAmounts(passGo).map((quick) => (
            <button key={quick} className="chip" type="button" onClick={() => setAmount(String(quick))}>
              {money(quick)}
            </button>
          ))}
        </div>

        <label className="field">
          What for?
          <input
            className="input"
            placeholder="Income tax, Chance card, rent on Mumbai…"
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
