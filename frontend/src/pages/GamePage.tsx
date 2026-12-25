import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAction } from '../hooks/useAction';
import { useGame } from '../hooks/useGame';
import { useAuth } from '../auth/AuthContext';
import { AppBar } from '../components/AppBar';
import { LoadingPage, StopPage } from '../components/StopPage';
import { BankerDashboard } from './banker/BankerDashboard';
import { PlayerApp } from './player/PlayerApp';
import { api } from '../api/client';

export function GamePage() {
  const { code = '' } = useParams<{ code: string }>();
  const room = code.toUpperCase();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const { state, error, loading, live, refresh, accept } = useGame(code);
  const [asPlayer, setAsPlayer] = useState(false);

  if (loading) {
    return (
      <>
        <AppBar />
        <LoadingPage text={`Opening table ${room}…`} />
      </>
    );
  }

  // Any failure to open a table always keeps a way out on the screen.
  if (error || !state) {
    const needsSeat = (error ?? '').includes('Join this table');
    return (
      <>
        <AppBar />
        <StopPage
          eyebrow={needsSeat ? 'Not seated yet' : 'Can’t open that table'}
          title={needsSeat ? 'You need a seat first.' : 'That table didn’t open.'}
          alert
        >
          <p className="muted">{error ?? 'The table could not be loaded.'}</p>
          <div className="col">
            {needsSeat && (
              <button
                className="btn wide"
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await run(() => api.joinGame(code))) await refresh();
                }}
              >
                {busy ? 'Joining…' : `Join table ${room}`}
              </button>
            )}
            <button className="btn quiet wide" type="button" onClick={refresh}>
              Try again
            </button>
            <button className="btn quiet wide" type="button" onClick={() => navigate('/lobby')}>
              Back to your tables
            </button>
          </div>
        </StopPage>
      </>
    );
  }

  const table = { state, live, onChange: accept };
  const isBanker = state.players.some((p) => p.userId === user?.id && p.banker);
  return isBanker && !asPlayer ? (
    <BankerDashboard {...table} onSwitchView={() => setAsPlayer(true)} />
  ) : (
    <PlayerApp {...table} canSwitchBack={isBanker} onSwitchView={() => setAsPlayer(false)} />
  );
}
