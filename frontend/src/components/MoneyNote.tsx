import type { Denomination } from '../api/types';

/** A single banknote, drawn to match the printed set: engraved frame, banner, oval. */
export function MoneyNote({ note, width = 190, name = 'MONOPOLY PAY' }: { note: Denomination; width?: number; name?: string }) {
  const height = Math.round(width * 0.46);
  return (
    <div className="note" style={{ width, height, background: note.paper, color: note.ink }} aria-label={`${note.value} note`}>
      <div className="note-frame" style={{ borderColor: note.ink }}>
        <div className="note-banner" style={{ background: note.ink, color: note.paper }}>
          {name}
        </div>
        <span className="note-corner tl">{note.short}</span>
        <span className="note-corner tr">M</span>
        <span className="note-corner bl">M</span>
        <span className="note-corner br">{note.short}</span>
        <div className="note-oval" style={{ borderColor: note.ink }}>
          <span className="note-value">{note.value.toLocaleString('en-US')}</span>
        </div>
      </div>
    </div>
  );
}
