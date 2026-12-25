import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/AppBar';
import { api } from '../api/client';
import type { Game } from '../api/types';

import { Icon } from '../components/Icons';
import { CashPiles } from '../components/Cash';
import { SpotlightCard } from '../reactbits';
import { money } from '../lib';
import { tokensFor, useMoney } from '../money';
import { useToast } from '../components/Toaster';

/**
 * Boards differ in what the money is worth, not in how banking works. These are the three
 * shapes people actually own; everything is editable underneath.
 */
const PRESETS = [
  { id: 'classic', label: 'Classic', symbol: '₹', blurb: 'The usual board', starting: 1500, float: 15140, passGo: 200 },
  { id: 'here-now', label: 'Here & Now', symbol: '₹', blurb: 'Plays in lakhs', starting: 2_000_000, float: 20_580_000, passGo: 200_000 },
  { id: 'junior', label: 'Junior', symbol: '₹', blurb: 'Coins and small notes', starting: 31, float: 300, passGo: 2 },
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
  const preview = (amount: number) => money(amount, symbol.trim() || moneySet.symbol);

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setSymbol(preset.symbol);
    setStartingBalance(preset.starting);
    setBankBalance(preset.float);
    setPassGo(preset.passGo);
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
      <main id="main" className="wrap-page">
        <h1 className="page-title">Your tables</h1>
        <div className="lobby">
          <SpotlightCard className="card lobby-start" spotlightColor="#c6b8e6">
            <h2>Start a table</h2>
            <p className="muted small">You’ll be the banker.</p>
            <form
              className="col gap-lg"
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

              <fieldset className="plain">
                <legend className="field">Which board are you playing?</legend>
                <div className="presets">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      className="preset"
                      type="button"
                      aria-pressed={startingBalance === preset.starting && passGo === preset.passGo}
                      onClick={() => applyPreset(preset)}
                    >
                      <b>{preset.label}</b>
                      <span>{preset.blurb}</span>
                      <span className="mono">{money(preset.starting, preset.symbol)}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <p className="field dealt-label">Each player starts with</p>
                <CashPiles amount={startingBalance} tokens={tokensFor(moneySet.denominations, passGo)} symbol={symbol.trim() || moneySet.symbol} empty="Nothing yet." />
              </div>

              <button className="btn quiet sm self-start" type="button" onClick={() => setShowOptions((v) => !v)} aria-expanded={showOptions}>
                {showOptions ? 'Hide money settings' : 'Change the money'}
              </button>

            {showOptions && (
              <div className="col fade-in">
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
                      placeholder="₹"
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
          </SpotlightCard>

          <div className="col gap-lg">
            <SpotlightCard className="card" spotlightColor="#7fd0e8">
              <h2>Join a table</h2>
              <form
                className="col"
                onSubmit={(e) => {
                  e.preventDefault();
                  join(joinCode);
                }}
              >
                <label className="field">
                  Room code, from the banker’s screen
                  <input
                    className="input code"
                    placeholder="XXXX"
                    value={joinCode}
                    maxLength={6}
                    autoComplete="off"
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  />
                </label>
                <button className="btn wide" type="submit" disabled={busy || joinCode.trim().length < 4}>
                  Take a seat
                </button>
              </form>
            </SpotlightCard>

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
                        <span className="mono">{game.code}</span> · {game.status === 'ENDED' ? 'finished' : `${money(game.bankBalance, game.currencySymbol)} in the bank`}
                      </span>
                    </span>
                    <Icon name={game.status === 'ENDED' ? 'flag' : 'arrow'} />
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
