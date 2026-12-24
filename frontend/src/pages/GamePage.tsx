import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useGame } from '../hooks/useGame';
import { useAuth } from '../auth/AuthContext';
import { AppBar } from '../components/AppBar';
import { BankerDashboard } from './BankerDashboard';
import { PlayerApp } from './PlayerApp';
import { api } from '../api/client';
import { useToast } from '../components/Toaster';

export function GamePage() {
  const { code } = useParams<{ code: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();
  const game = useGame(code);
  const [joining, setJoining] = useState(false);
  const [asPlayer, setAsPlayer] = useState(false);

  if (game.loading) {
    return (
      <>
        <AppBar />
        <main id="main" className="stop" style={{ alignItems: 'center' }}>
          <div className="spinner" />
          <p className="muted">Opening table {code?.toUpperCase()}…</p>
          <span className="sr-only" role="status">
            Loading the table
          </span>
        </main>
      </>
    );
  }

  // Any failure to open a table always keeps a way out on the screen.
  if (game.error || !game.state) {
    const needsSeat = (game.error ?? '').includes('Join this table');
    return (
      <>
        <AppBar />
        <main id="main" className="stop" role="alert">
          <span className="eyebrow">{needsSeat ? 'Not seated yet' : 'Can’t open that table'}</span>
          <h1 style={{ fontSize: 38 }}>{needsSeat ? 'You need a seat first.' : 'That table didn’t open.'}</h1>
          <p className="muted">{game.error ?? 'The table could not be loaded.'}</p>
          <div className="col">
            {needsSeat && (
              <button
                className="btn wide"
                type="button"
                disabled={joining}
                onClick={async () => {
                  setJoining(true);
                  try {
                    await api.joinGame(code!);
                    await game.refresh();
                  } catch (e) {
                    notify(e instanceof Error ? e.message : 'Could not join.', 'error');
                  } finally {
                    setJoining(false);
                  }
                }}
              >
                {joining ? 'Joining…' : `Join table ${code?.toUpperCase()}`}
              </button>
            )}
            <button className="btn ghost wide" type="button" onClick={() => game.refresh()}>
              Try again
            </button>
            <button className="btn ghost wide" type="button" onClick={() => navigate('/lobby')}>
              Back to your tables
            </button>
          </div>
        </main>
      </>
    );
  }

  const me = game.state.players.find((p) => p.userId === user?.id);
  const isBanker = Boolean(me?.banker);

  if (isBanker && !asPlayer) {
    return <BankerDashboard game={game} onSwitchView={() => setAsPlayer(true)} />;
  }
  return <PlayerApp game={game} canSwitchBack={isBanker} onSwitchView={() => setAsPlayer(false)} />;
}
