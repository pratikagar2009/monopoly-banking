import { memo, useId } from 'react';
import type { Token } from '../money';
import { currency, money } from '../lib';
import { motifFor } from './motifs';

const W = 460;
const H = 202;

/** Interleaved sine bands: the fine engraved waves behind every printed note. */
function waves(rows: number, amp: number, freq: number, phase: number): string {
  let d = '';
  for (let r = 0; r < rows; r++) {
    const base = (r / (rows - 1)) * (H + 20) - 10;
    for (let x = 0; x <= W; x += 10) {
      const y = base + Math.sin(x * freq + phase + r * 0.42) * amp + Math.sin(x * freq * 2.3 - r * 0.3) * amp * 0.4;
      d += `${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`;
    }
  }
  return d;
}

/** A spirograph rosette, the other half of the engraver's vocabulary. */
function rosette(cx: number, cy: number, r: number, lobes: number): string {
  let d = '';
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const rr = r * (0.72 + 0.26 * Math.sin(a * lobes + (k * Math.PI) / 3));
      d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }
  }
  return d;
}

const WAVES_A = waves(19, 7, 0.021, 0);
const WAVES_B = waves(19, 7, 0.021, Math.PI);
const ROSETTE = rosette(236, 104, 88, 12);

const HINDI: Record<number, string> = {
  500: 'पाँच सौ रुपये',
  200: 'दो सौ रुपये',
  100: 'एक सौ रुपये',
  50: 'पचास रुपये',
  20: 'बीस रुपये',
  10: 'दस रुपये',
};
const HINDI_THOUSANDS: Record<number, string> = {
  500: 'पाँच लाख रुपये',
  200: 'दो लाख रुपये',
  100: 'एक लाख रुपये',
  50: 'पचास हज़ार रुपये',
  20: 'बीस हज़ार रुपये',
  10: 'दस हज़ार रुपये',
};

const devanagari = (n: number | string) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]);

/** "500" on an ordinary note; "5 Lakh" or "50,000" on a table that plays in lakhs. */
function face(token: Token): { digits: string; hindi: string } {
  if (token.unit === 1) return { digits: String(token.face), hindi: devanagari(token.face) };
  return token.face >= 100
    ? { digits: `${token.face / 100} Lakh`, hindi: `${devanagari(token.face / 100)} लाख` }
    : { digits: `${token.face},000`, hindi: `${devanagari(token.face)} हज़ार` };
}

/**
 * Play money in the visual language of the current Indian series: the same base colours,
 * monuments, Devanagari numerals, windowed thread, bleed lines and growing serial digits.
 *
 * Deliberately not a copy. There is no portrait, no state emblem, no bank name and no
 * signature, and every note says it is for play. Keep it that way.
 */
const Note = memo(function Note({ token, serial, symbol }: { token: Token; serial: string; symbol: string }) {
  const uid = useId().replace(/:/g, '');
  const { paper, ink } = token;
  const { digits, hindi } = face(token);
  const rupee = symbol === '₹';
  const words = rupee ? (token.unit === 1 ? HINDI : HINDI_THOUSANDS)[token.face] : undefined;
  const bleed = { 100: 4, 200: 4, 500: 5 }[token.face] ?? 0;
  const label = `${symbol}${digits}`;
  // Three-digit faces and long symbols both have to fit the same panel.
  const big = label.length > 5 ? 38 : label.length > 3 ? 50 : 60;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="banknote-svg" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`p${uid}`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor={`color-mix(in srgb, ${paper} 84%, ${ink})`} />
          <stop offset="0.24" stopColor={paper} />
          <stop offset="0.52" stopColor={`color-mix(in srgb, ${paper} 48%, #fffdf4)`} />
          <stop offset="0.76" stopColor={`color-mix(in srgb, ${paper} 72%, #fffdf4)`} />
          <stop offset="1" stopColor={paper} />
        </linearGradient>
        <linearGradient id={`t${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f7a4d" />
          <stop offset="0.5" stopColor="#2b5fb0" />
          <stop offset="1" stopColor="#1f7a4d" />
        </linearGradient>
        <linearGradient id={`c${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.1" stopColor="#14693f" />
          <stop offset="0.9" stopColor="#23509c" />
        </linearGradient>
        <clipPath id={`k${uid}`}>
          <rect width={W} height={H} rx="9" />
        </clipPath>
      </defs>

      <g clipPath={`url(#k${uid})`} color={ink}>
        <rect width={W} height={H} fill={`url(#p${uid})`} />
        <path d={WAVES_A} fill="none" stroke={ink} strokeWidth="0.6" opacity="0.2" />
        <path d={WAVES_B} fill="none" stroke={ink} strokeWidth="0.6" opacity="0.2" />
        <path d={ROSETTE} fill="none" stroke={ink} strokeWidth="0.55" opacity="0.26" />

        {/* Woven border bands, top and bottom */}
        {[0, H - 11].map((y) => (
          <g key={y}>
            <rect y={y} width={W} height="11" fill={ink} opacity="0.86" />
            {Array.from({ length: 24 }, (_, i) => (
              <path key={i} d={`M${i * 20} ${y + 5.5} l5 -3.6 l5 3.6 l-5 3.6 Z`} fill={paper} opacity="0.75" />
            ))}
          </g>
        ))}

        {/* Bleed lines: the raised strokes at each edge that tell notes apart by touch */}
        {Array.from({ length: bleed }, (_, i) => (
          <g key={i} stroke={ink} strokeWidth="3" strokeLinecap="round">
            <line x1="6" x2="15" y1={72 + i * 13} y2={68 + i * 13} />
            <line x1={W - 15} x2={W - 6} y1={72 + i * 13} y2={68 + i * 13} />
          </g>
        ))}

        {/* Left panel */}
        <text x="24" y="37" className="bn-serial" fill={ink}>
          {serial}
        </text>
        <text x="24" y="103" fontSize={big} className="bn-face" fill={ink}>
          {label}
        </text>
        <text x="25" y="140" className="bn-hindi" fontSize="29" fill={ink}>
          {rupee ? '₹' : ''}
          {hindi}
        </text>
        <text x="25" y="171" className="bn-play" fill={ink}>
          FOR PLAY ONLY
        </text>

        {/* The monument sits where a portrait would */}
        <ellipse cx="236" cy="104" rx="71" ry="74" fill="#fffdf4" opacity="0.5" />
        <g transform="translate(172 47) scale(1.07)" fill="none" stroke={ink} strokeWidth="1.15" strokeLinejoin="round" strokeLinecap="round">
          {motifFor(token.face).art}
        </g>

        {/* Windowed security thread */}
        <g>
          <rect x="318" y="11" width="6" height={H - 22} fill={ink} opacity="0.13" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x="318" y={17 + i * 30} width="6" height="19" rx="1" fill={`url(#t${uid})`} />
          ))}
        </g>

        {/* Right panel */}
        <text x="438" y="38" textAnchor="end" className="bn-brand" fill={ink}>
          बैंकर की मेज़
        </text>
        <text x="438" y="52" textAnchor="end" className="bn-micro" fill={ink}>
          BANKER’S TABLE
        </text>
        <g transform="translate(414 84)" fill="none" stroke={ink} strokeWidth="1.6">
          <circle r="20" />
          <circle r="16.5" strokeWidth="0.8" />
          <rect x="-8.5" y="-8.5" width="17" height="17" rx="4" transform="rotate(14)" />
          <g fill={ink} stroke="none" transform="rotate(14)">
            <circle cx="-4" cy="-4" r="1.7" />
            <circle r="1.7" />
            <circle cx="4" cy="4" r="1.7" />
          </g>
        </g>
        <text x="438" y="142" textAnchor="end" fontSize={big * 0.58} className="bn-face" fill={`url(#c${uid})`}>
          {label}
        </text>
        <text x="438" y="162" textAnchor="end" className="bn-words" fill={ink}>
          {words}
        </text>
        <text x="438" y="182" textAnchor="end" className="bn-serial" fill={ink}>
          {Array.from(serial).map((ch, i) => (
            <tspan key={i} fontSize={10 + i * 0.9}>
              {ch}
            </tspan>
          ))}
        </text>
      </g>
    </svg>
  );
});

const COIN_RIM = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2);

const Coin = memo(function Coin({ token, symbol }: { token: Token; symbol: string }) {
  const uid = useId().replace(/:/g, '');
  const { paper, ink } = token;
  return (
    <svg viewBox="0 0 120 120" className="coin-svg" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`m${uid}`} cx="0.35" cy="0.28" r="0.95">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor={paper} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${paper} 62%, ${ink})`} />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill={`color-mix(in srgb, ${paper} 60%, ${ink})`} />
      <circle cx="60" cy="60" r="55" fill={`url(#m${uid})`} />
      {COIN_RIM.map((a) => (
        <circle key={a} cx={60 + Math.cos(a) * 50} cy={60 + Math.sin(a) * 50} r="1.4" fill={ink} opacity="0.5" />
      ))}
      {/* Grain sprigs on either side of the numeral */}
      {[-1, 1].map((side) => (
        <g key={side} stroke={ink} fill={ink} opacity="0.65" transform={`translate(60 0) scale(${side} 1)`}>
          <path d="M20 96 Q42 76 38 42" fill="none" strokeWidth="1.6" />
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx={39.5 - i * 1.6 + (i > 2 ? -i : 0)} cy={44 + i * 10} rx="2.4" ry="5" transform={`rotate(${20 + i * 6} ${39.5 - i * 1.6} ${44 + i * 10})`} stroke="none" />
          ))}
        </g>
      ))}
      <text x="60" y="38" textAnchor="middle" className="bn-face" fontSize={symbol.length > 2 ? 12 : 20} fill={ink}>
        {symbol}
      </text>
      <text x="60" y="82" textAnchor="middle" className="bn-face" fontSize={token.unit > 1 ? 36 : 50} fill={ink}>
        {token.unit > 1 ? `${token.face}K` : token.face}
      </text>
      <text x="60" y="98" textAnchor="middle" className="bn-micro" fill={ink}>
        PLAY
      </text>
    </svg>
  );
});

/** One note or coin. Fills the width of whatever holds it. */
export function Cash({ token, decorative = false, symbol = currency() }: { token: Token; decorative?: boolean; symbol?: string }) {
  // A stable, made-up serial: the same design always shows the same number.
  const serial = `0KR ${String(token.value * 7919 + 104729).slice(-6).padStart(6, '0')}`;
  return (
    <span
      className={token.coin ? 'coin' : 'banknote'}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `${money(token.value, symbol)} ${token.coin ? 'coin' : 'note'}`}
    >
      {token.coin ? <Coin token={token} symbol={symbol} /> : <Note token={token} serial={serial} symbol={symbol} />}
    </span>
  );
}
