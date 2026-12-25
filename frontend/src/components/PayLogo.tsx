/** The rupee mark, drawn rather than typed so it looks the same on every phone. */
export function PayLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="18" fill="#fafafa" />
      <path d="M20 17h25M20 27h25M20 17h8c7 0 11 4 11 10s-4 10-11 10h-7l16 14" fill="none" stroke="#0a0a0a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
