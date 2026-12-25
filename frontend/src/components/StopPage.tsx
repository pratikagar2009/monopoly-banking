import type { ReactNode } from 'react';

/** A full page with one thing to say and a way out. Every dead end in the app uses it. */
export function StopPage({
  eyebrow,
  title,
  alert = false,
  children,
}: {
  eyebrow: string;
  title: string;
  /** Read out at once, for failures the player didn't cause by navigating. */
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <main id="main" className="stop" role={alert ? 'alert' : undefined}>
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

export function LoadingPage({ text }: { text: string }) {
  return (
    <main id="main" className="stop" style={{ alignItems: 'center' }}>
      <div className="spinner" />
      <p className="muted" role="status">
        {text}
      </p>
    </main>
  );
}
