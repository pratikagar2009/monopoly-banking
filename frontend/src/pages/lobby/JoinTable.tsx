import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SpotlightCard } from '../../reactbits';
import { api } from '../../api/client';
import { useAction } from '../../hooks/useAction';

export function JoinTable() {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [code, setCode] = useState('');
  const ready = code.trim().length >= 4;

  async function join() {
    const state = await run(() => api.joinGame(code.trim()));
    if (state) navigate(`/g/${state.game.code}`);
  }

  return (
    <SpotlightCard className="card" spotlightColor="#7fd0e8">
      <h2>Join a table</h2>
      <form
        className="col"
        onSubmit={(e) => {
          e.preventDefault();
          join();
        }}
      >
        <label className="field">
          Room code, from the banker’s screen
          <input
            className="input code"
            placeholder="XXXX"
            value={code}
            maxLength={6}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
        <button className="btn wide" type="submit" disabled={busy || !ready}>
          Take a seat
        </button>
      </form>
    </SpotlightCard>
  );
}
