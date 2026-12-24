import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/AppBar';
import { api } from '../api/client';
import type { Game } from '../api/types';

import { useMoney } from '../money';
import { useToast } from '../components/Toaster';

/**
 * Boards differ in what the money is worth, not in how banking works. These are the three
 * shapes people actually own; everything is editable underneath.
 */
const PRESETS = [
  { id: 'classic', label: 'Classic', symbol: 'M', starting: 1500, float: 15140, passGo: 200 },
  { id: 'here-now', label: 'Here & Now', symbol: 'M', starting: 2_000_000, float: 20_580_000, passGo: 200_000 },
  { id: 'junior', label: 'Junior', symbol: 'M', starting: 31, float: 300, passGo: 2 },
] as const;

export function Lobby() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const moneySet = useMoney();
  const [games, setGames] = useState<Game[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [tableName, setTableName] = useState('');
  const [symbol, setSymbol] = useState(moneySet.symbol);
  const [startingBalance, setStartingBalance] = useState(moneySet.startingCash);
  const [bankBalance, setBankBalance] = useState(moneySet.bankFloat);
  const [passGo, setPassGo] = useState(moneySet.passGo);
  const [freeParking, setFreeParking] = useState(false);

  // The money file is fetched in the background; adopt its defaults when it lands.
  useEffect(() => {
    setSymbol(moneySet.symbol);
    setStartingBalance(moneySet.startingCash);
    setBankBalance(moneySet.bankFloat);
    setPassGo(moneySet.passGo);
  }, [moneySet]);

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

  /** Preview amounts in the symbol being typed here, without touching the table-wide one. */
  const preview = (amount: number) => `${symbol.trim() || 'M'} ${Math.round(amount).toLocaleString('en-US')}`;

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setSymbol(preset.symbol);
    setStartingBalance(preset.starting);
    setBankBalance(preset.float);
    setPassGo(preset.passGo);
    setShowOptions(true);
  }

  async function createTable() {
    setBusy(true);
    try {
      const state = await api.createGame({
        name: tableName || undefined,
        startingBalance,
        bankBalance,
        passGoAmount: passGo,
        freeParkingRule: freeParking,
        currencySymbol: symbol || undefined,
      });
      navigate(`/g/${state.game.code}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not start the table.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function join(code: string) {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length < 4) {
      notify('Room codes are four characters.', 'error');
      return;
    }
    setBusy(true);
    try {
      const state = await api.joinGame(trimmed);
      navigate(`/g/${state.game.code}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not join that table.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AppBar />
      <main
        id="main"
        className="wrap-page"
        style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}
      >
        <section className="card">
          <div className="card-hd">
            <h1 style={{ fontSize: 22 }}>Start a table</h1>
            <span className="eyebrow">you become the banker</span>
          </div>
          <form
            className="card-bd col"
            onSubmit={(e) => {
              e.preventDefault();
              createTable();
            }}
          >
            <label className="field">
              Table name
              <input
                className="input"
                placeholder="Sunday night"
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                maxLength={60}
              />
            </label>

            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend className="eyebrow" style={{ marginBottom: 6 }}>
                Which board is on the floor?
              </legend>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    className="chip"
                    type="button"
                    aria-pressed={startingBalance === preset.starting && passGo === preset.passGo}
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <button className="btn ghost sm" type="button" onClick={() => setShowOptions((v) => !v)} aria-expanded={showOptions}>
              {showOptions ? 'Hide the money setup' : 'Money setup'}
            </button>

            {showOptions && (
              <div className="col fade-in" style={{ gap: 10 }}>
                <div className="split">
                  <label className="field">
                    Starting cash
                    <input
                      className="input"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={startingBalance}
                      onChange={(e) => setStartingBalance(Number(e.target.value))}
                    />
                  </label>
                  <label className="field">
                    Bank float
                    <input
                      className="input"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={bankBalance}
                      onChange={(e) => setBankBalance(Number(e.target.value))}
                    />
                  </label>
                </div>
                <div className="split">
                  <label className="field">
                    Passing GO pays
                    <input
                      className="input"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={passGo}
                      onChange={(e) => setPassGo(Number(e.target.value))}
                    />
                  </label>
                  <label className="field">
                    Money symbol
                    <input
                      className="input"
                      value={symbol}
                      onChange={(e) => setSymbol(e.target.value)}
                      maxLength={8}
                      placeholder="M"
                    />
                  </label>
                </div>
                <label className="check">
                  <input type="checkbox" checked={freeParking} onChange={(e) => setFreeParking(e.target.checked)} />
                  Taxes and fines pile up on Free Parking
                </label>
              </div>
            )}

            <button className="btn wide" type="submit" disabled={busy}>
              {busy ? 'Setting up…' : `Deal ${preview(startingBalance)} each and start`}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-hd">
            <h2 style={{ fontSize: 22 }}>Join a table</h2>
            <span className="eyebrow">room code</span>
          </div>
          <form
            className="card-bd col"
            onSubmit={(e) => {
              e.preventDefault();
              join(joinCode);
            }}
          >
            <label className="field">
              <span className="sr-only">Room code</span>
              <input
                className="input code"
                placeholder="XXXX"
                value={joinCode}
                maxLength={6}
                autoComplete="off"
                aria-label="Room code"
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
            </label>
            <button className="btn wide" type="submit" disabled={busy || joinCode.trim().length < 4}>
              Take a seat
            </button>
            <p className="muted" style={{ fontSize: 13 }}>
              The banker’s screen shows this code at the top.
            </p>
          </form>
        </section>

        <section className="card">
          <div className="card-hd">
            <h2 style={{ fontSize: 22 }}>Your tables</h2>
            <span className="eyebrow">{games.length}</span>
          </div>
          <div className="card-bd col" style={{ gap: 8 }}>
            {loadError && (
              <div className="banner error" role="alert">
                {loadError}
              </div>
            )}
            {!loadError && games.length === 0 && (
              <p className="muted" style={{ fontSize: 14 }}>
                Nothing yet — start one on the left.
              </p>
            )}
            {games.map((game) => (
              <button key={game.id} className="payee" type="button" onClick={() => navigate(`/g/${game.code}`)}>
                <span className="tok" aria-hidden="true">
                  {game.status === 'ENDED' ? '🏁' : '🎲'}
                </span>
                <span className="grow">
                  <span style={{ fontWeight: 600, display: 'block' }}>{game.name}</span>
                  <span className="eyebrow">
                    {game.code} · bank {game.currencySymbol} {game.bankBalance.toLocaleString('en-US')}
                  </span>
                </span>
                <span className="chip">{game.status.toLowerCase()}</span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
