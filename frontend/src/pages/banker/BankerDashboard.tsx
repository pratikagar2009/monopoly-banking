import { useState } from 'react';
import { AppBar, TableStatus } from '../../components/AppBar';
import { Amount, CashPiles } from '../../components/Cash';
import { Modal } from '../../components/Modal';
import { SpotlightCard } from '../../reactbits';
import { api } from '../../api/client';
import type { GameState, Player } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import type { TableProps } from '../../hooks/useGame';
import { describeTxn, money } from '../../lib';
import { useTokens } from '../../money';
import { BankMoney, type Direction } from './BankMoney';
import { LedgerPanel } from './LedgerPanel';
import { PlayerCard } from './PlayerCard';
import { PotPayout } from './PotPayout';

type Dialog = { kind: 'money'; player: Player; direction: Direction } | { kind: 'pot' } | { kind: 'end' };

export function BankerDashboard({ state, live, onChange, onSwitchView }: TableProps & { onSwitchView: () => void }) {
  const { user } = useAuth();
  const { busy, run } = useAction();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { game, players, transactions } = state;
  const { code } = game;
  const tokens = useTokens(game.passGoAmount);

  const ended = game.status === 'ENDED';
  const locked = busy || ended;
  const tableTotal = players.reduce((sum, p) => sum + p.balance, 0) + game.bankBalance + game.freeParkingPot;
  const latest = transactions[0];
  const closeDialog = () => setDialog(null);

  /** Every button here does the same three things: ask the server, show the result, close the dialog. */
  async function act(request: () => Promise<GameState>, success: string) {
    const next = await run(request, success);
    if (next) {
      onChange(next);
      closeDialog();
    }
  }

  function moveMoney(player: Player, direction: Direction, amount: number, note: string) {
    // With the house rule on, fines and taxes pile up on Free Parking instead of returning to the bank.
    const pot = game.freeParkingRule ? 'FREE_PARKING' : 'BANK';
    return direction === 'PAY'
      ? act(() => api.transfer(code, { from: 'BANK', to: player.id, amount, reason: 'BONUS', note }), `Bank paid ${player.name}`)
      : act(() => api.transfer(code, { from: player.id, to: pot, amount, reason: 'FEE', note }), `${player.name} paid the bank`);
  }

  return (
    <>
      <AppBar
        right={
          <>
            <TableStatus code={code} live={live} />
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
              <Amount value={game.bankBalance} />
            </div>
            <p className="muted small">
              {ended ? 'Game over. ' : ''}
              {money(tableTotal)} in play across the table
            </p>
            <div className="row wrap">
              {game.freeParkingRule && (
                <button
                  className="btn quiet sm"
                  type="button"
                  disabled={locked || game.freeParkingPot <= 0}
                  onClick={() => setDialog({ kind: 'pot' })}
                >
                  Free Parking pot: {money(game.freeParkingPot)}
                </button>
              )}
              <button className="btn quiet sm" type="button" disabled={locked} onClick={() => setDialog({ kind: 'end' })}>
                End game
              </button>
            </div>
          </div>
          {tokens.length > 0 && <CashPiles amount={game.bankBalance} tokens={tokens} empty="The vault is empty." />}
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
              {players.map((player) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  isMe={player.userId === user?.id}
                  passGo={game.passGoAmount}
                  disabled={locked}
                  onPassGo={() => act(() => api.passGo(code, player.id), `${player.name} passed GO`)}
                  onMoney={(direction) => setDialog({ kind: 'money', player, direction })}
                />
              ))}
            </div>
            {players.length === 1 && !ended && (
              <p className="muted invite">
                Nobody else is here yet. Players sign in and join with <b className="mono">{code}</b>.
              </p>
            )}
          </section>

          <LedgerPanel
            transactions={transactions}
            disabled={locked}
            onUndo={(txn) => act(() => api.undo(code, txn.id), 'Undone.')}
          />
        </div>
      </main>

      {dialog?.kind === 'money' && (
        <BankMoney
          player={dialog.player}
          direction={dialog.direction}
          passGo={game.passGoAmount}
          busy={busy}
          onClose={closeDialog}
          onSubmit={(direction, amount, note) => moveMoney(dialog.player, direction, amount, note)}
        />
      )}

      {dialog?.kind === 'pot' && (
        <PotPayout
          pot={game.freeParkingPot}
          players={players}
          busy={busy}
          onClose={closeDialog}
          onPick={(player) => act(() => api.collectFreeParking(code, player.id), `${player.name} collected the pot`)}
        />
      )}

      {dialog?.kind === 'end' && (
        <Modal title="End this game?" onClose={closeDialog}>
          <div className="col">
            <p className="muted">Balances stay readable for everyone, but no more money can move. This cannot be undone.</p>
            <div className="split">
              <button className="btn" type="button" disabled={busy} onClick={() => act(() => api.endGame(code), 'Game ended.')}>
                End the game
              </button>
              <button className="btn quiet" type="button" onClick={closeDialog}>
                Keep playing
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
