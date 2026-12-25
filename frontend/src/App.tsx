import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useAuth } from './auth/AuthContext';
import { Landing } from './pages/Landing';
import { Lobby } from './pages/lobby/Lobby';
import { GamePage } from './pages/GamePage';
import { AppBar } from './components/AppBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingPage, StopPage } from './components/StopPage';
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
      <StopPage eyebrow="404" title="No such page.">
        <p className="muted">
          Nothing lives at <code className="mono">{pathname}</code>. If you were opening a table, the room code
          goes in on the join screen rather than in the address bar.
        </p>
        <div className="split">
          <Link className="btn" to="/lobby">
            Your tables
          </Link>
          <Link className="btn quiet" to="/">
            Start again
          </Link>
        </div>
      </StopPage>
    </>
  );
}

export function App() {
  const { user, loading, error, retry } = useAuth();

  if (loading) return <LoadingPage text="Opening the bank…" />;

  // The server never answered. Say so and offer a retry, instead of spinning for ever.
  if (error) {
    return (
      <StopPage eyebrow="Can’t reach the bank" title="The bank isn’t answering." alert>
        <p className="muted">{error}</p>
        {import.meta.env.DEV && (
          <p className="muted small">
            Running this locally? <code className="mono">npm run dev</code> starts the server alongside this page.
          </p>
        )}
        <button className="btn" type="button" onClick={retry}>
          Try again
        </button>
      </StopPage>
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
