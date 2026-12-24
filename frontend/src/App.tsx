import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useAuth } from './auth/AuthContext';
import { Landing } from './pages/Landing';
import { Lobby } from './pages/Lobby';
import { GamePage } from './pages/GamePage';
import { AppBar } from './components/AppBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { ReactNode } from 'react';

function GoogleGate({ children }: { children: ReactNode }) {
  const { config } = useAuth();
  if (config?.googleEnabled && config.googleClientId) {
    return <GoogleOAuthProvider clientId={config.googleClientId}>{children}</GoogleOAuthProvider>;
  }
  return <>{children}</>;
}

/** A real page, not a silent redirect — a dead URL should still say where you are. */
function NotFound() {
  const { pathname } = useLocation();
  return (
    <>
      <AppBar />
      <main className="stop" id="main">
        <span className="eyebrow">404</span>
        <h1 style={{ fontSize: 40 }}>No such page.</h1>
        <p className="muted">
          Nothing lives at <code className="mono">{pathname}</code>. If you were opening a table, the room code
          goes in on the join screen rather than in the address bar.
        </p>
        <div className="split">
          <Link className="btn" to="/lobby" style={{ textDecoration: 'none' }}>
            Your tables
          </Link>
          <Link className="btn ghost" to="/" style={{ textDecoration: 'none' }}>
            Start again
          </Link>
        </div>
      </main>
    </>
  );
}

export function App() {
  const { user, loading, error, retry } = useAuth();

  if (loading) {
    return (
      <main className="stop" style={{ alignItems: 'center' }}>
        <div className="spinner" />
        <p className="muted">Opening the bank…</p>
        <span className="sr-only" role="status">
          Loading
        </span>
      </main>
    );
  }

  // The server never answered. Say so and offer a retry, instead of spinning for ever.
  if (error) {
    return (
      <main className="stop" role="alert">
        <span className="eyebrow">Can’t reach the bank</span>
        <h1 style={{ fontSize: 40 }}>The server isn’t answering.</h1>
        <p className="muted">{error}</p>
        <p className="muted" style={{ fontSize: 14 }}>
          If you are running this locally, check the API is up on port 8080 — <code className="mono">npm run dev</code>{' '}
          starts it alongside this page.
        </p>
        <button className="btn" type="button" onClick={retry}>
          Try again
        </button>
      </main>
    );
  }

  return (
    <GoogleGate>
      <Routes>
        <Route path="/" element={user ? <Navigate to="/lobby" replace /> : <Landing />} />
        <Route path="/lobby" element={user ? <Lobby /> : <Navigate to="/" replace />} />
        <Route
          path="/g/:code"
          element={
            user ? (
              <ErrorBoundary where="At the table">
                <GamePage />
              </ErrorBoundary>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </GoogleGate>
  );
}
