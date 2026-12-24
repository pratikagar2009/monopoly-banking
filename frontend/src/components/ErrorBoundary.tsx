import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Shown above the message, so the player knows which part of the app stopped. */
  where?: string;
  /** Lets a parent clear whatever state caused the crash when the player retries. */
  onReset?: () => void;
}

interface State {
  error: Error | null;
}

/**
 * React tears the whole tree down when a render throws, which is what left the app on a
 * blank screen that only a refresh could fix. This catches the throw and keeps something
 * on the page — including a way out that doesn't need the router to still be working.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the detail in the console for whoever is running the dev server.
    console.error('Banker’s Table hit an error:', error, info.componentStack);
  }

  private retry = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="stop" role="alert">
        <span className="eyebrow">{this.props.where ?? 'Something broke'}</span>
        <h1 style={{ fontSize: 40 }}>The table tipped over.</h1>
        <p className="muted">
          Your money is safe — balances live on the server, not in this page. Try again, and if it keeps
          happening, go back to your tables and open the game fresh.
        </p>
        <pre>{error.message || String(error)}</pre>
        <div className="split">
          <button className="btn" type="button" onClick={this.retry}>
            Try again
          </button>
          <a className="btn ghost" href="/lobby" style={{ textDecoration: 'none' }}>
            Back to your tables
          </a>
        </div>
        <button className="btn ghost sm" type="button" onClick={() => window.location.reload()}>
          Reload the app
        </button>
      </main>
    );
  }
}
