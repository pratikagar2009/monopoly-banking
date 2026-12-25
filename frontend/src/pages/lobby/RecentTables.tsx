import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { api } from '../../api/client';
import type { Game } from '../../api/types';
import { money } from '../../lib';

export function RecentTables() {
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .myGames()
      .then((list) => {
        if (!cancelled) {
          setGames(list);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Could not load your tables.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="card">
      <h2>Recent</h2>
      {loadError && (
        <div className="banner error" role="alert">
          {loadError}
        </div>
      )}
      {!loadError && games.length === 0 && <p className="muted small">No tables yet. Start one, or join with a code.</p>}
      <div className="list">
        {games.map((game) => (
          <button key={game.id} className="payee" type="button" onClick={() => navigate(`/g/${game.code}`)}>
            <span className="grow">
              <b>{game.name}</b>
              <span className="sub">
                <span className="mono">{game.code}</span> ·{' '}
                {game.status === 'ENDED' ? 'finished' : `${money(game.bankBalance, game.currencySymbol)} in the bank`}
              </span>
            </span>
            <Icon name={game.status === 'ENDED' ? 'flag' : 'arrow'} />
          </button>
        ))}
      </div>
    </section>
  );
}
