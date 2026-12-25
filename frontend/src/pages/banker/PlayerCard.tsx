import { Amount } from '../../components/Cash';
import { Disc } from '../../components/Disc';
import { SpotlightCard } from '../../reactbits';
import type { Player } from '../../api/types';
import { money } from '../../lib';
import type { Direction } from './BankMoney';

export function PlayerCard({
  player,
  isMe,
  passGo,
  disabled,
  onPassGo,
  onMoney,
}: {
  player: Player;
  isMe: boolean;
  passGo: number;
  disabled: boolean;
  onPassGo: () => void;
  onMoney: (direction: Direction) => void;
}) {
  return (
    <SpotlightCard
      className={`card pcol ${player.bankrupt ? 'bankrupt' : ''}`}
      spotlightColor="#c6b8e6"
      role="group"
      aria-label={`${player.name}, ${money(player.balance)}`}
    >
      <div className="row">
        <Disc>{player.tokenEmoji}</Disc>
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
          disabled={disabled}
          aria-label={`${player.name} passed GO, pay ${money(passGo)}`}
          onClick={onPassGo}
        >
          GO +{money(passGo)}
        </button>
        <button
          className="btn quiet sm"
          type="button"
          disabled={disabled}
          aria-label={`Pay ${player.name}`}
          onClick={() => onMoney('PAY')}
        >
          Pay
        </button>
        <button
          className="btn quiet sm"
          type="button"
          disabled={disabled}
          aria-label={`Charge ${player.name}`}
          onClick={() => onMoney('CHARGE')}
        >
          Charge
        </button>
      </div>
    </SpotlightCard>
  );
}
