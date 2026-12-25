import { Disc } from '../../components/Disc';
import { Modal } from '../../components/Modal';
import type { Player } from '../../api/types';
import { money } from '../../lib';

export function PotPayout({
  pot,
  players,
  busy,
  onClose,
  onPick,
}: {
  pot: number;
  players: Player[];
  busy: boolean;
  onClose: () => void;
  onPick: (player: Player) => void;
}) {
  return (
    <Modal title="Pay out the Free Parking pot" onClose={onClose}>
      <div className="col">
        <p className="muted">{money(pot)} is waiting. Who landed on it?</p>
        {players.map((player) => (
          <button key={player.id} className="payee" type="button" disabled={busy} onClick={() => onPick(player)}>
            <Disc>{player.tokenEmoji}</Disc>
            <b className="grow">{player.name}</b>
            <span className="money">{money(player.balance)}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
