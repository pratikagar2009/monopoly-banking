/** The Monopoly Pay mark: a banknote-oval M, so money reads as money anywhere it appears. */
export function PayLogo({ size = 28, withWordmark = false, label }: { size?: number; withWordmark?: boolean; label?: string }) {
  return (
    <span className="row" style={{ gap: 8 }}>
      <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Monopoly Pay">
        <rect x="1.5" y="1.5" width="61" height="61" rx="14" fill="#140f11" />
        <rect x="6" y="6" width="52" height="52" rx="11" fill="none" stroke="#ff2d8e" strokeWidth="1.8" />
        <ellipse cx="32" cy="32" rx="21" ry="15" fill="none" stroke="#ebff00" strokeWidth="1.6" />
        <text
          x="32"
          y="41"
          textAnchor="middle"
          fontFamily="'Big Shoulders Display', 'IBM Plex Sans', sans-serif"
          fontWeight="800"
          fontSize="28"
          fill="#f5f3f4"
        >
          M
        </text>
      </svg>
      {withWordmark && (
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, letterSpacing: '0.04em', lineHeight: 1 }}>
          {label ?? 'MONOPOLY PAY'}
        </span>
      )}
    </span>
  );
}
