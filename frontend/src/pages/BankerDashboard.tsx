import { useMemo, useState } from 'react';
import { AppBar, TableStatus } from '../components/AppBar';
import { Amount, CashPiles } from '../components/Cash';
import { Icon } from '../components/Icons';
import { SpotlightCard } from '../reactbits';
import { tokensFor, useMoney } from '../money';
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
  const moneySet = useMoney();
  const tokens = useMemo(
    () => tokensFor(moneySet.denominations, state.game.passGoAmount),
    [moneySet.denominations, state.game.passGoAmount],
  );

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
          <>
            <TableStatus code={code} live={game.live} />
            <button className="btn quiet sm" type="button" onClick={onSwitchView}>
              My wallet
            </button>
          </>
        }
      />

      <main id="main" className="dash">
        <h1 className="sr-only">Banker’s table, room {code}</h1>
        <SpotlightCard className="card vault" spotlightColor="#f6bc45" spotlightSize={420}>
          <div className="vault-main">
            <p className="muted">Bank vault</p>
            <div className="vault-amt">
              <Amount value={state.game.bankBalance} />
            </div>
            <p className="muted small">
              {ended ? 'Game over. ' : ''}
              {money(tableTotal)} in play across the table
            </p>
            <div className="row wrap">
              {state.game.freeParkingRule && (
                <button
                  className="btn quiet sm"
                  type="button"
                  disabled={busy || ended || state.game.freeParkingPot <= 0}
                  onClick={() => setPayoutOpen(true)}
                >
                  Free Parking pot: {money(state.game.freeParkingPot)}
                </button>
              )}
              <button className="btn quiet sm" type="button" disabled={busy || ended} onClick={() => setConfirmEnd(true)}>
                End game
              </button>
            </div>
          </div>
          {tokens.length > 0 && <CashPiles amount={state.game.bankBalance} tokens={tokens} empty="The vault is empty." />}
        </SpotlightCard>

        {/* What just happened, announced once for screen readers. */}
        <p className="sr-only" role="status" aria-live="polite">
          {latest ? `${describeTxn(latest, null).text}, ${money(latest.amount)}` : 'Nothing has moved yet.'}
        </p>

        <div className="dash-cols">
          <section aria-labelledby="players-h">
            <h2 id="players-h" className="section-title">
              Players
            </h2>
            <div className="player-cols">
              {state.players.map((player) => {
                const isMe = player.userId === user?.id;
                return (
                  <SpotlightCard
                    key={player.id}
                    className={`card pcol ${player.bankrupt ? 'bankrupt' : ''}`}
                    spotlightColor="#c6b8e6"
                    role="group"
                    aria-label={`${player.name}, ${money(player.balance)}`}
                  >
                    <div className="row">
                      <span className="tok" aria-hidden="true">
                        {player.tokenEmoji}
                      </span>
                      <span className="grow ellipsis">
                        <b>{player.name}</b>
                        <span className="muted">
                          {isMe ? ' (you)' : ''}
                          {player.bankrupt ? ' · bankrupt' : ''}
                        </span>
                      </span>
                    </div>
                    <div className="bal">
                      <Amount value={player.balance} />
                    </div>
                    <div className="pcol-actions">
                      <button
                        className="btn sm"
                        type="button"
                        disabled={busy || ended}
                        aria-label={`${player.name} passed GO, pay ${money(state.game.passGoAmount)}`}
                        onClick={async () => {
                          const next = await run(api.passGo(code, player.id), `${player.name} passed GO`);
                          if (next) game.setState(next);
                        }}
                      >
                        GO +{money(state.game.passGoAmount)}
                      </button>
                      <button
                        className="btn quiet sm"
                        type="button"
                        disabled={busy || ended}
                        aria-label={`Pay ${player.name}`}
                        onClick={() => setMoneyModal({ player, direction: 'PAY' })}
                      >
                        Pay
                      </button>
                      <button
                        className="btn quiet sm"
                        type="button"
                        disabled={busy || ended}
                        aria-label={`Charge ${player.name}`}
                        onClick={() => setMoneyModal({ player, direction: 'CHARGE' })}
                      >
                        Charge
                      </button>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
            {state.players.length === 1 && !ended && (
              <p className="muted invite">
                Nobody else is here yet. Players sign in and join with <b className="mono">{code}</b>.
              </p>
            )}
          </section>

          <section aria-labelledby="ledger-h">
            <h2 id="ledger-h" className="section-title">
              Ledger
            </h2>
            <div className="card ledger">
              {state.transactions.length === 0 && <p className="muted small">Nothing has moved yet.</p>}
              <ul className="rows">
                {state.transactions.map((txn) => {
                  const { text } = describeTxn(txn, null);
                  return (
                    <li key={txn.id} className={txn.reversed ? 'reversed' : undefined}>
                      <span className="grow">
                        {text}
                        <span className="sub">
                          <span className="sr-only">{fullTime(txn.createdAt)}</span>
                          <span aria-hidden="true">{timeOfDay(txn.createdAt)}</span>
                          {txn.reversed ? ' · undone' : ''}
                        </span>
                      </span>
                      <span className="money">{money(txn.amount)}</span>
                      {!txn.reversed && txn.reason !== 'REVERSAL' && (
                        <button
                          className="btn quiet icon"
                          type="button"
                          disabled={busy || ended}
                          title="Undo"
                          aria-label={`Undo: ${text}, ${money(txn.amount)}`}
                          onClick={async () => {
                            const next = await run(api.undo(code, txn.id), 'Undone.');
                            if (next) game.setState(next);
                          }}
                        >
                          <Icon name="undo" size={18} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>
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
            <p className="muted">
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
                <b className="grow">{player.name}</b>
                <span className="money">{money(player.balance)}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {confirmEnd && (
        <Modal title="End this game?" onClose={() => setConfirmEnd(false)}>
          <div className="col">
            <p className="muted">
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
              <button className="btn quiet" type="button" onClick={() => setConfirmEnd(false)}>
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
