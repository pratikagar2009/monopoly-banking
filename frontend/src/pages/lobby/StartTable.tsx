import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CashPiles } from '../../components/Cash';
import { SpotlightCard } from '../../reactbits';
import { api } from '../../api/client';
import { useAction } from '../../hooks/useAction';
import { money } from '../../lib';
import { tokensFor, useMoney } from '../../money';

/** What a table is opened with. */
interface Terms {
  currencySymbol: string;
  startingBalance: number;
  bankBalance: number;
  passGoAmount: number;
}

/**
 * Boards differ in what the money is worth, not in how banking works. These are the three
 * shapes people actually own; everything is editable underneath.
 */
const PRESETS: { id: string; label: string; blurb: string; terms: Terms }[] = [
  {
    id: 'classic',
    label: 'Classic',
    blurb: 'The usual board',
    terms: { currencySymbol: '₹', startingBalance: 1500, bankBalance: 15140, passGoAmount: 200 },
  },
  {
    id: 'here-now',
    label: 'Here & Now',
    blurb: 'Plays in lakhs',
    terms: { currencySymbol: '₹', startingBalance: 2_000_000, bankBalance: 20_580_000, passGoAmount: 200_000 },
  },
  {
    id: 'junior',
    label: 'Junior',
    blurb: 'Coins and small notes',
    terms: { currencySymbol: '₹', startingBalance: 31, bankBalance: 300, passGoAmount: 2 },
  },
];

export function StartTable() {
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const moneySet = useMoney();
  const [tableName, setTableName] = useState('');
  const [freeParking, setFreeParking] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [terms, setTerms] = useState<Terms>(PRESETS[0].terms);
  const set = (change: Partial<Terms>) => setTerms((current) => ({ ...current, ...change }));
  const symbol = terms.currencySymbol.trim() || moneySet.symbol;

  // The money file is fetched in the background; adopt its defaults when it lands.
  useEffect(() => {
    setTerms({
      currencySymbol: moneySet.symbol,
      startingBalance: moneySet.startingCash,
      bankBalance: moneySet.bankFloat,
      passGoAmount: moneySet.passGo,
    });
  }, [moneySet]);

  async function start() {
    const state = await run(() =>
      api.createGame({ ...terms, currencySymbol: symbol, name: tableName || undefined, freeParkingRule: freeParking }),
    );
    if (state) navigate(`/g/${state.game.code}`);
  }

  return (
    <SpotlightCard className="card lobby-start" spotlightColor="#c6b8e6">
      <h2>Start a table</h2>
      <p className="muted small">You’ll be the banker.</p>
      <form
        className="col gap-lg"
        onSubmit={(e) => {
          e.preventDefault();
          start();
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
                aria-pressed={
                  terms.startingBalance === preset.terms.startingBalance && terms.passGoAmount === preset.terms.passGoAmount
                }
                onClick={() => set(preset.terms)}
              >
                <b>{preset.label}</b>
                <span>{preset.blurb}</span>
                <span className="mono">{money(preset.terms.startingBalance, preset.terms.currencySymbol)}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <p className="field dealt-label">Each player starts with</p>
          <CashPiles
            amount={terms.startingBalance}
            tokens={tokensFor(moneySet.denominations, terms.passGoAmount)}
            symbol={symbol}
            empty="Nothing yet."
          />
        </div>

        <button
          className="btn quiet sm self-start"
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          aria-expanded={showOptions}
        >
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
                  value={terms.startingBalance}
                  onChange={(e) => set({ startingBalance: Number(e.target.value) })}
                />
              </label>
              <label className="field">
                Bank float
                <input
                  className="input"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={terms.bankBalance}
                  onChange={(e) => set({ bankBalance: Number(e.target.value) })}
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
                  value={terms.passGoAmount}
                  onChange={(e) => set({ passGoAmount: Number(e.target.value) })}
                />
              </label>
              <label className="field">
                Money symbol
                <input
                  className="input"
                  value={terms.currencySymbol}
                  onChange={(e) => set({ currencySymbol: e.target.value })}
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
          {busy ? 'Setting up…' : `Deal ${money(terms.startingBalance, symbol)} each and start`}
        </button>
      </form>
    </SpotlightCard>
  );
}
