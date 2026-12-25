import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/AppBar';
import { GoogleButton } from '../components/GoogleButton';
import { useAuth } from '../auth/AuthContext';
import { Cash } from '../components/BankNote';
import { Aurora, GlareHover, ShinyText, SpotlightCard } from '../reactbits';
import { tokensFor, useMoney } from '../money';

export function Landing() {
  const { config, signInAsDev } = useAuth();
  const navigate = useNavigate();
  const [devName, setDevName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moneySet = useMoney();
  const notes = tokensFor(moneySet.denominations, moneySet.passGo).filter((t) => !t.coin);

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
    <div className="landing">
      <div className="landing-sky" aria-hidden="true">
        <Aurora colorStops={['#5b46b8', '#1c86ad', '#d98a1f']} amplitude={0.9} blend={0.6} speed={0.5} mouseInteraction={false} />
      </div>
      <AppBar />
      <main id="main">
        <section className="hero">
          <h1>
            Nobody wants to
            <br />
            be the banker.
          </h1>
          <p className="lede">
            So let the phone do it. Everyone holds their own rupees, rent takes a swipe, and the vault always adds up.
          </p>

          <div className="signin">
            {config?.googleEnabled && <GoogleButton onDone={() => navigate('/lobby')} />}
            {config?.devLoginEnabled && (
              <form className="signin-form" onSubmit={devSignIn}>
                <label className="sr-only" htmlFor="dev-name">
                  Your name
                </label>
                <input
                  id="dev-name"
                  className="input"
                  placeholder="Your name"
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  maxLength={40}
                  autoComplete="given-name"
                />
                <button className="btn" type="submit" disabled={busy || !devName.trim()}>
                  {busy ? 'Signing in…' : 'Take a seat'}
                </button>
              </form>
            )}
            {config && !config.googleEnabled && (
              <p className="muted small">
                {config.devLoginEnabled
                  ? 'Google sign-in is off on this server, so a name is enough.'
                  : 'Google sign-in isn’t set up on this server yet. The README explains how to switch it on.'}
              </p>
            )}
            {error && (
              <div className="banner error" role="alert">
                {error}
              </div>
            )}
          </div>
        </section>

        {notes.length > 0 && (
          <ul className="fan" aria-label="The notes this bank deals in">
            {notes.map((note, i) => (
              <li key={note.value} style={{ '--k': i - (notes.length - 1) / 2 } as React.CSSProperties}>
                <GlareHover width="100%" height="auto" background="transparent" borderColor="transparent" borderRadius="8px" glareOpacity={0.45}>
                  <Cash token={note} symbol={moneySet.symbol} />
                </GlareHover>
              </li>
            ))}
          </ul>
        )}

        <section className="features">
          <SpotlightCard className="card" spotlightColor="#f6bc45">
            <h2>Pay like it’s cash</h2>
            <p className="muted">Swipe notes up until it adds up, or type the amount. Scan a player’s code to choose who gets it.</p>
          </SpotlightCard>
          <SpotlightCard className="card" spotlightColor="#7fd0e8">
            <h2>Works on every board</h2>
            <p className="muted">Set the starting cash and GO money per table. Cards and houses stay on the board where they belong.</p>
          </SpotlightCard>
          <SpotlightCard className="card" spotlightColor="#c6b8e6">
            <h2>The vault is honest</h2>
            <p className="muted">Every rupee comes from somewhere and has a timestamp. The banker can undo any payment.</p>
          </SpotlightCard>
        </section>
        <p className="landing-foot">
          <ShinyText text="Play money. Not legal tender, not e₹, and not connected to the RBI." color="#a3a3a3" shineColor="#fafafa" speed={5} />
        </p>
      </main>
    </div>
  );
}
