import type { ReactNode } from 'react';

/** The round badge beside a name: a playing piece or an icon. Decorative, since the name says it. */
export function Disc({ children, tone }: { children: ReactNode; tone?: 'in' | 'out' }) {
  return (
    <span className={tone ? `tok ${tone}` : 'tok'} aria-hidden="true">
      {children}
    </span>
  );
}
