import { Amount, CashPiles } from '../../components/Cash';
import { Disc } from '../../components/Disc';
import { Icon } from '../../components/Icons';
import { SpotlightCard } from '../../reactbits';
import type { GameState, Player } from '../../api/types';
import { fitLength, money } from '../../lib';
import type { Token } from '../../money';
import type { PayStart } from './PayTab';

export function WalletTab({
  me,
  state: { game, players },
  tokens,
  onPay,
}: {
  me: Player;
  state: GameState;
  tokens: Token[];
  onPay: (start: PayStart) => void;
}) {
  const ended = game.status === 'ENDED';
  return (
    <div className="col gap-lg fade-in">
      <section className="balance" aria-labelledby="balance-label">
        <p id="balance-label" className="muted">
          {me.name}’s wallet
        </p>
        <div className="balance-amt" style={fitLength(me.balance)} role="status" aria-live="polite">
          <Amount value={me.balance} />
        </div>
      </section>

      <div className="actions">
        <button type="button" disabled={ended} onClick={() => onPay('choose')}>
          <span className="action-disc primary">
            <Icon name="send" size={22} />
          </span>
          Pay
        </button>
        <button type="button" disabled={ended} onClick={() => onPay('scan')}>
          <span className="action-disc">
            <Icon name="scan" size={22} />
          </span>
          Scan
        </button>
        <button type="button" disabled={ended} onClick={() => onPay('receive')}>
          <span className="action-disc">
            <Icon name="receive" size={22} />
          </span>
          Receive
        </button>
      </div>

      {tokens.length > 0 && (
        <SpotlightCard className="card" spotlightColor="#c6b8e6">
          <h2>Your cash</h2>
          <CashPiles amount={me.balance} tokens={tokens} empty="Your wallet is empty." />
        </SpotlightCard>
      )}

      <section className="card">
        <h2>At the table</h2>
        <ul className="rows">
          {players.map((player) => (
            <li key={player.id}>
              <Disc>{player.tokenEmoji}</Disc>
              <span className="grow">
                {player.name}
                <span className="muted">
                  {player.id === me.id ? ' (you)' : ''}
                  {player.banker ? ' · banker' : ''}
                </span>
              </span>
              <span className="money">{money(player.balance)}</span>
            </li>
          ))}
          <li>
            <Disc>
              <Icon name="bank" size={16} />
            </Disc>
            <span className="grow">Bank vault</span>
            <span className="money">{money(game.bankBalance)}</span>
          </li>
          {game.freeParkingRule && (
            <li>
              <Disc>
                <Icon name="parking" size={16} />
              </Disc>
              <span className="grow">Free Parking pot</span>
              <span className="money">{money(game.freeParkingPot)}</span>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
