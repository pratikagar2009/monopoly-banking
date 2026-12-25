import { Suspense, lazy, useCallback, useState } from 'react';
import { Disc } from '../../components/Disc';
import { Icon } from '../../components/Icons';
import { useToast } from '../../components/Toaster';
import type { Game, Player } from '../../api/types';
import { money } from '../../lib';

// The camera library is most of the bundle and few people open it, so it loads on demand.
const QrScanner = lazy(() => import('../../components/QrScanner').then((m) => ({ default: m.QrScanner })));

/** Choose who gets the money: tap a name, scan their code, or type it. */
export function PayeePicker({
  game,
  others,
  startScanning,
  onPick,
}: {
  game: Game;
  others: Player[];
  startScanning: boolean;
  /** A player id, "BANK" or "FREE_PARKING". */
  onPick: (target: string) => void;
}) {
  const { notify } = useToast();
  const [scanning, setScanning] = useState(startScanning);
  const [typedCode, setTypedCode] = useState('');
  const stopScanning = useCallback(() => setScanning(false), []);

  function pickByCode(raw: string) {
    const wanted = raw.trim().toUpperCase();
    const match = others.find((p) => p.payCode.toUpperCase() === wanted);
    if (match) onPick(match.id);
    else notify(`No player here with the code ${wanted}.`, 'error');
  }

  return (
    <div className="col gap-lg fade-in">
      <h2 className="page-title">Pay who?</h2>

      {scanning && (
        <Suspense fallback={<div className="scanner-box" />}>
          <QrScanner
            onClose={stopScanning}
            onResult={(text) => {
              setScanning(false);
              pickByCode(text);
            }}
          />
        </Suspense>
      )}

      <div className="list">
        {others.map((player) => (
          <button key={player.id} className="payee" type="button" onClick={() => onPick(player.id)}>
            <Disc>{player.tokenEmoji}</Disc>
            <b className="grow">{player.name}</b>
            <span className="mono muted">{player.payCode}</span>
          </button>
        ))}
        <button className="payee" type="button" onClick={() => onPick('BANK')}>
          <Disc>
            <Icon name="bank" size={16} />
          </Disc>
          <b className="grow">The Bank</b>
        </button>
        {game.freeParkingRule && (
          <button className="payee" type="button" onClick={() => onPick('FREE_PARKING')}>
            <Disc>
              <Icon name="parking" size={16} />
            </Disc>
            <b className="grow">Free Parking pot</b>
            <span className="money">{money(game.freeParkingPot)}</span>
          </button>
        )}
      </div>

      {!scanning && (
        <button className="btn quiet wide" type="button" onClick={() => setScanning(true)}>
          <Icon name="scan" /> Scan a code
        </button>
      )}

      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          pickByCode(typedCode);
        }}
      >
        <label className="field grow">
          Or type their code
          <input
            className="input code"
            placeholder="XXXX"
            maxLength={6}
            autoComplete="off"
            value={typedCode}
            onChange={(e) => setTypedCode(e.target.value.toUpperCase())}
          />
        </label>
        <button className="btn quiet" type="submit" disabled={typedCode.trim().length < 4}>
          Find
        </button>
      </form>
    </div>
  );
}
