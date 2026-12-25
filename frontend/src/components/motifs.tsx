import type { ReactNode } from 'react';

/**
 * The monument each denomination is known for, as line art in a 120 × 100 box.
 * Drawn for this app rather than traced from the printed notes.
 */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function wheel(cx: number, cy: number, r: number, spokes: number) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} />
      <circle cx={cx} cy={cy} r={r * 0.84} />
      <circle cx={cx} cy={cy} r={r * 0.24} />
      <circle cx={cx} cy={cy} r={r * 0.1} fill="currentColor" />
      {range(spokes).map((i) => {
        const a = (i / spokes) * Math.PI * 2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        return (
          <g key={i}>
            <line x1={cx + x * r * 0.24} y1={cy + y * r * 0.24} x2={cx + x * r * 0.84} y2={cy + y * r * 0.84} />
            {r > 25 && <circle cx={cx + x * r * 0.55} cy={cy + y * r * 0.55} r={r * 0.075} fill="currentColor" />}
          </g>
        );
      })}
      {r > 25 &&
        range(40).map((i) => {
          const a = (i / 40) * Math.PI * 2;
          return <circle key={i} cx={cx + Math.cos(a) * r * 0.92} cy={cy + Math.sin(a) * r * 0.92} r="0.9" fill="currentColor" stroke="none" />;
        })}
    </g>
  );
}

const dome = (x: number, y: number, r: number) =>
  `M${x - r} ${y} C${x - r * 1.25} ${y - r} ${x - r * 0.4} ${y - r * 1.3} ${x} ${y - r * 1.9} C${x + r * 0.4} ${y - r * 1.3} ${x + r * 1.25} ${y - r} ${x + r} ${y} Z`;

const arch = (x: number, base: number, w: number, h: number) =>
  `M${x - w / 2} ${base} V${base - h * 0.6} Q${x - w / 2} ${base - h * 0.85} ${x} ${base - h} Q${x + w / 2} ${base - h * 0.85} ${x + w / 2} ${base - h * 0.6} V${base}`;

/** ₹500 — the Red Fort, Delhi. */
const redFort = (
  <g>
    <path d="M4 92 H116 M8 92 V60 H34 M86 60 H112 V92" />
    {range(7).map((i) => <path key={i} d={`M${9 + i * 3.6} 60 v-3 h2 v3`} />)}
    {range(7).map((i) => <path key={`r${i}`} d={`M${87 + i * 3.6} 60 v-3 h2 v3`} />)}
    <path d="M34 92 V38 H46 V92 M74 92 V38 H86 V92 M32 38 H48 M72 38 H88 M34 52 H46 M74 52 H86 M34 72 H46 M74 72 H86" />
    <path d="M36 38 V31 H44 V38 M76 38 V31 H84 V38" />
    <path d={`${dome(40, 31, 5)} ${dome(80, 31, 5)}`} />
    <path d="M46 46 H74 M46 50 H74" />
    <path d={arch(60, 92, 20, 36)} />
    <path d={arch(60, 92, 12, 24)} />
    {range(6).map((i) => <path key={`c${i}`} d={dome(49.5 + i * 4.2, 45, 1.7)} />)}
    <path d="M60 41 V14 M60 15 L74 19 L60 23" />
    {[14, 24, 96, 106].map((x) => <path key={x} d={arch(x, 88, 6, 17)} />)}
  </g>
);

/** ₹200 — the Great Stupa, Sanchi. */
const sanchi = (
  <g>
    <path d="M6 92 H114 M12 92 V80 H108 V92 M18 80 V72 H102 V80" />
    <path d="M24 72 C22 40 42 28 60 28 C78 28 98 40 96 72" />
    <path d="M27 60 H93 M31 50 H89 M39 39 H81" opacity="0.6" />
    <path d="M51 28 V20 H69 V28 M51 24 H69 M60 20 V6 M52 16 H68 M54.5 11.5 H65.5 M57 7.5 H63" />
    {range(16).map((i) => <path key={i} d={`M${15 + i * 6} 92 V80`} opacity="0.7" />)}
    <path d="M12 86 H108" opacity="0.7" />
    <path d="M50 92 V54 H53 V92 M67 92 V54 H70 V92 M44 58 Q60 53 76 58 M44 64 Q60 59 76 64 M46 70 Q60 66 74 70" strokeWidth="1.6" />
  </g>
);

/** ₹100 — Rani ki Vav, the stepwell at Patan. */
const raniKiVav = (
  <g>
    {range(5).map((i) => (
      <path key={i} d={`M${4 + i * 8} 94 V${22 + i * 10} H${20 + i * 8} M${116 - i * 8} 94 V${22 + i * 10} H${100 - i * 8}`} />
    ))}
    {range(3).map((tier) => {
      const y = 44 + tier * 18;
      return (
        <g key={tier}>
          <path d={`M36 ${y} H84 M34 ${y - 3} H86`} />
          {range(5).map((i) => <path key={i} d={`M${39 + i * 10} ${y} V${y + 14} M${41 + i * 10} ${y} V${y + 14} M${37 + i * 10} ${y + 2} H${43 + i * 10}`} />)}
          <path d={`M36 ${y + 14} H84`} />
        </g>
      );
    })}
    <path d="M40 94 H80 M36 41 L44 32 H76 L84 41 M48 32 L54 25 H66 L72 32" />
    <path d={dome(60, 25, 4)} />
  </g>
);

/** ₹50 — the stone chariot at Hampi. */
const hampi = (
  <g>
    <path d="M10 94 H110 M26 80 H94 V72 H26 Z M30 72 V66 H90 V72" />
    {[34, 42, 50, 70, 78, 86].map((x) => <path key={x} d={`M${x - 1.6} 66 V42 M${x + 1.6} 66 V42 M${x - 3.5} 63 H${x + 3.5} M${x - 3.5} 45 H${x + 3.5}`} />)}
    <path d={arch(60, 66, 12, 22)} />
    <path d="M24 42 H96 L90 36 H30 Z M36 36 L40 30 H80 L84 36 M44 30 L48 24 H72 L76 30 M52 24 V18 H68 V24" />
    <path d={dome(60, 18, 6)} />
    {wheel(38, 82, 12, 12)}
    {wheel(82, 82, 12, 12)}
  </g>
);

/** ₹20 — the Kailasa temple, Ellora. */
const ellora = (
  <g>
    <path d="M4 94 H116 M10 94 V64 H40 V94 M80 94 V64 H110 V94 M8 64 H42 M78 64 H112" />
    {[17, 25, 33, 87, 95, 103].map((x) => <path key={x} d={`M${x - 2} 94 V68 H${x + 2} V94`} />)}
    <path d="M40 94 V52 H80 V94 M36 52 H84 M42 52 V44 H78 V52 M39 44 H81 M46 44 V36 H74 V44 M43 36 H77 M50 36 V28 H70 V36 M47 28 H73" />
    <path d={dome(60, 28, 9)} />
    <path d="M60 11 V5" />
    <path d={arch(60, 94, 16, 30)} />
    <path d={`${arch(48, 52, 6, 7)} ${arch(60, 52, 6, 7)} ${arch(72, 52, 6, 7)} ${arch(54, 44, 5, 6)} ${arch(66, 44, 5, 6)}`} />
    <path d="M14 64 V56 H36 V64 M84 64 V56 H106 V64 M18 56 L25 49 L32 56 M88 56 L95 49 L102 56" />
  </g>
);

const MOTIFS: Record<number, { art: ReactNode; name: string }> = {
  500: { art: redFort, name: 'Red Fort' },
  200: { art: sanchi, name: 'Sanchi Stupa' },
  100: { art: raniKiVav, name: 'Rani ki Vav' },
  50: { art: hampi, name: 'Hampi chariot' },
  20: { art: ellora, name: 'Ellora' },
  10: { art: wheel(60, 50, 44, 16), name: 'Konark wheel' },
};

export function motifFor(face: number) {
  return MOTIFS[face] ?? MOTIFS[10];
}
