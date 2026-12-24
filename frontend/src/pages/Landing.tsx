import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/AppBar';
import { GoogleButton } from '../components/GoogleButton';
import { useAuth } from '../auth/AuthContext';
import { MoneyNote } from '../components/MoneyNote';
import { PayLogo } from '../components/PayLogo';
import { useMoney } from '../money';
import { money } from '../lib';

export function Landing() {
  const { config, signInAsDev } = useAuth();
  const navigate = useNavigate();
  const [devName, setDevName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moneySet = useMoney();

  async function devSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!devName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await signInAsDev(devName.trim());
      navigate('/lobby');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AppBar />
      <main id="main" className="wrap-page">
        <section className="hero">
          <div>
            <span className="eyebrow">Banking for any Monopoly board</span>
            <h1 style={{ margin: '10px 0 14px' }}>
              Nobody wants to
              <br />
              be the banker.
            </h1>
            <p className="lede muted">
              So let the phone do it. Balances, rent, fines and the bank vault — tracked to the note, settled in
              one tap, and visible to everyone at the table at the same instant. Keep your own cards and houses on
              the board where they belong.
            </p>

            <div className="card" style={{ marginTop: 24, maxWidth: 420 }}>
              <div className="card-hd">
                <h2 style={{ fontSize: 20 }}>Take your seat</h2>
                <span className="eyebrow">sign in</span>
              </div>
              <div className="card-bd col" style={{ gap: 14 }}>
                {config?.googleEnabled ? (
                  <GoogleButton onDone={() => navigate('/lobby')} />
                ) : (
                  <div className="banner info">
                    Google sign-in isn’t configured on this server yet. Use a local name below — see the README to
                    switch Google on.
                  </div>
                )}

                {config?.devLoginEnabled && (
                  <form className="col" style={{ gap: 8 }} onSubmit={devSignIn}>
                    <label className="field">
                      Or play locally with just a name
                      <input
                        className="input"
                        placeholder="e.g. Ananya"
                        value={devName}
                        onChange={(e) => setDevName(e.target.value)}
                        maxLength={40}
                        autoComplete="given-name"
                      />
                    </label>
                    <button className="btn wide" type="submit" disabled={busy || !devName.trim()}>
                      {busy ? 'Signing in…' : 'Continue'}
                    </button>
                  </form>
                )}
                {error && (
                  <div className="banner error" role="alert">
                    {error}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col" style={{ gap: 14 }}>
            <div className="row" style={{ gap: 10 }}>
              <PayLogo size={24} withWordmark label={moneySet.name.toUpperCase()} />
              <span className="eyebrow">{money(moneySet.bankFloat)} in the box</span>
            </div>
            {moneySet.denominations.length > 0 && (
              <div className="note-strip">
                {moneySet.denominations.map((note) => (
                  <MoneyNote key={note.value} note={note} width={112} name={moneySet.name.toUpperCase()} />
                ))}
              </div>
            )}
            <p className="muted" style={{ fontSize: 13 }}>
              Starting cash, the GO payout and what the money is called are all set per table — so the same app
              banks for a classic board, a Here &amp; Now board in millions, or a Junior board in ones.
            </p>
          </div>
        </section>

        <section className="feature-grid" style={{ marginBottom: 48 }}>
          <div>
            <h2 style={{ fontSize: 17, marginBottom: 6 }}>The vault is honest</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              Every note comes from somewhere. The bank’s balance only moves when a real transaction does, and the
              table always adds up.
            </p>
          </div>
          <div>
            <h2 style={{ fontSize: 17, marginBottom: 6 }}>Works on every board</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              No property cards to photograph or maintain. You say what a payment was for in your own words — “rent
              on Mumbai” — and it lands in both ledgers.
            </p>
          </div>
          <div>
            <h2 style={{ fontSize: 17, marginBottom: 6 }}>Rent in two taps</h2>
            <p className="muted" style={{ fontSize: 14 }}>
              Scan their code, type the amount, done. The banker can undo anything, and every rupee has a timestamp.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
