import { useMemo, useState } from 'react';
import { AppBar } from '../components/AppBar';
import { QrCode } from '../components/QrCode';
import { QrScanner } from '../components/QrScanner';
import { MoneyNote } from '../components/MoneyNote';
import { useMoney, toNotes } from '../money';
import { useToast } from '../components/Toaster';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import type { GameHook } from '../hooks/useGame';
import type { Player } from '../api/types';
import { describeTxn, fullTime, money, quickAmounts, timeOfDay } from '../lib';

type Tab = 'wallet' | 'pay' | 'history';

const TAB_LABEL: Record<Tab, string> = {
  wallet: 'Wallet',
  pay: 'Pay',
  history: 'History',
};

export function PlayerApp({
  game,
  canSwitchBack,
  onSwitchView,
}: {
  game: GameHook;
  canSwitchBack: boolean;
  onSwitchView: () => void;
}) {
  const { user } = useAuth();
  const state = game.state!;
  const me = state.players.find((p) => p.userId === user?.id);
  const [tab, setTab] = useState<Tab>('wallet');
  const moneySet = useMoney();

  const myTxns = useMemo(
    () => (me ? state.transactions.filter((t) => t.from.playerId === me.id || t.to.playerId === me.id) : []),
    [state.transactions, me],
  );

  if (!me) {
    return (
      <>
        <AppBar />
        <main id="main" className="stop" role="alert">
          <span className="eyebrow">Not seated</span>
          <h1 style={{ fontSize: 36 }}>You aren’t at this table.</h1>
          <p className="muted">Ask the banker for the room code and join from your tables.</p>
          <a className="btn" href="/lobby" style={{ textDecoration: 'none' }}>
            Back to your tables
          </a>
        </main>
      </>
    );
  }

  const ended = state.game.status === 'ENDED';

  return (
    <>
      <AppBar
        right={
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="chip">
              <span className="sr-only">Room code </span>
              {state.game.code}
            </span>
            <span className={`chip ${game.live ? 'live' : 'offline'}`}>
              <span aria-hidden="true">{game.live ? '●' : '○'}</span>
              {game.live ? 'live' : 'offline'}
            </span>
            {canSwitchBack && (
              <button className="btn ghost sm" type="button" onClick={onSwitchView}>
                Banker view
              </button>
            )}
          </div>
        }
      />

      <main id="main" className="player-shell">
        <h1 className="sr-only">
          Your wallet at room {state.game.code} — {TAB_LABEL[tab]}
        </h1>
        {ended && <div className="banner info">This game has finished. Balances are final.</div>}

        {tab === 'wallet' && (
          <div className="col fade-in">
            <section className="wallet" aria-labelledby="balance-label">
              <div className="eyebrow" id="balance-label">
                Your balance
              </div>
              <div className="amt" role="status" aria-live="polite">
                {money(me.balance)}
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                <span aria-hidden="true">{me.tokenEmoji} </span>
                {me.name} · pay code <b className="mono">{me.payCode}</b>
              </div>
            </section>

            <div className="split">
              <button className="btn" type="button" disabled={ended} onClick={() => setTab('pay')}>
                Pay someone
              </button>
              <button className="btn ghost" type="button" onClick={() => setTab('history')}>
                History
              </button>
            </div>

            <div className="stat-grid">
              <div className="stat">
                <div className="k">Players</div>
                <div className="v">{state.players.length}</div>
              </div>
              <div className="stat">
                <div className="k">Bank vault</div>
                <div className="v">{money(state.game.bankBalance)}</div>
              </div>
              {state.game.freeParkingRule && (
                <div className="stat">
                  <div className="k">Free Parking</div>
                  <div className="v">{money(state.game.freeParkingPot)}</div>
                </div>
              )}
            </div>

            {moneySet.denominations.length > 0 && (
              <section className="card">
                <div className="card-hd">
                  <h2 style={{ fontSize: 14 }}>In notes</h2>
                  <span className="eyebrow">{moneySet.name}</span>
                </div>
                <div className="card-bd col" style={{ gap: 6 }}>
                  {toNotes(me.balance, moneySet.denominations).map(({ note, count }) => (
                    <div key={note.value} className="drawer-row">
                      <span className="drawer-swatch" style={{ background: note.paper }} aria-hidden="true" />
                      <span className="grow">
                        {count} × {note.value.toLocaleString('en-US')}
                      </span>
                      <span>{money(note.value * count)}</span>
                    </div>
                  ))}
                  {me.balance === 0 && (
                    <span className="muted" style={{ fontSize: 13 }}>
                      Your drawer is empty.
                    </span>
                  )}
                </div>
              </section>
            )}

            <section className="card">
              <div className="card-hd">
                <h2 style={{ fontSize: 14 }}>At the table</h2>
                <span className="eyebrow">{state.players.length} players</span>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {state.players.map((player) => (
                  <li key={player.id} className="txn-row">
                    <span className="row" style={{ gap: 8 }}>
                      <span className="tok" aria-hidden="true">
                        {player.tokenEmoji}
                      </span>
                      <span>
                        {player.name}
                        {player.id === me.id ? ' (you)' : ''}
                        {player.banker ? ' · banker' : ''}
                      </span>
                    </span>
                    <span className="money">{money(player.balance)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {tab === 'pay' && (
          <PayTab
            me={me}
            others={state.players.filter((p) => p.id !== me.id)}
            game={game}
            onPaid={() => setTab('history')}
          />
        )}

        {tab === 'history' && (
          <div className="col fade-in">
            <section className="card">
              <div className="card-hd">
                <h2 style={{ fontSize: 14 }}>Your history</h2>
                <span className="eyebrow">{myTxns.length} entries</span>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {myTxns.length === 0 && <li className="txn-row muted">Nothing yet.</li>}
                {myTxns.map((txn) => {
                  const { delta, text } = describeTxn(txn, me.id);
                  return (
                    <li
                      key={txn.id}
                      className="txn-row"
                      style={txn.reversed ? { opacity: 0.5, textDecoration: 'line-through' } : undefined}
                    >
                      <span className="col" style={{ gap: 0 }}>
                        <span>{text}</span>
                        <span className="sm">
                          <span className="sr-only">{fullTime(txn.createdAt)}</span>
                          <span aria-hidden="true">{timeOfDay(txn.createdAt)}</span>
                          {txn.reversed ? ' · undone' : ''}
                        </span>
                      </span>
                      <span className={`money ${delta >= 0 ? 'pos' : 'neg'}`}>
                        {delta >= 0 ? '+' : '−'}
                        {money(Math.abs(delta))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}
      </main>

      <nav className="tabbar" aria-label="Your wallet">
        {(Object.keys(TAB_LABEL) as Tab[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            onClick={() => setTab(name)}
          >
            {TAB_LABEL[name]}
          </button>
        ))}
      </nav>
    </>
  );
}

// ------------------------------------------------------------------- pay tab

function PayTab({
  me,
  others,
  game,
  onPaid,
}: {
  me: Player;
  others: Player[];
  game: GameHook;
  onPaid: () => void;
}) {
  const { notify } = useToast();
  const moneySet = useMoney();
  const state = game.state!;
  const [target, setTarget] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [scanning, setScanning] = useState(false);
  const [typedCode, setTypedCode] = useState('');
  const [showReceive, setShowReceive] = useState(false);
  const [busy, setBusy] = useState(false);

  const targetLabel = useMemo(() => {
    if (target === 'BANK') return 'The Bank';
    if (target === 'FREE_PARKING') return 'Free Parking';
    return others.find((p) => p.id === target)?.name ?? '';
  }, [target, others]);

  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  function press(key: string) {
    setAmount((current) => {
      if (key === 'del') return current.slice(0, -1);
      const next = `${current}${key}`.replace(/^0+(?=\d)/, '');
      return next.length > 9 ? current : next;
    });
  }

  function findByCode(raw: string) {
    const wanted = raw.trim().toUpperCase();
    const match = others.find((p) => p.payCode.toUpperCase() === wanted);
    if (match) {
      setTarget(match.id);
      setTypedCode('');
    } else {
      notify(`No player here with the code ${wanted}.`, 'error');
    }
  }

  async function pay() {
    if (!target || !valid) return;
    setBusy(true);
    try {
      const next = await api.transfer(state.game.code, {
        from: me.id,
        to: target,
        amount: value,
        reason: note.toLowerCase().includes('rent') ? 'RENT' : 'TRANSFER',
        note: note || undefined,
      });
      game.setState(next);
      notify(`Sent ${money(value)} to ${targetLabel}.`);
      setAmount('');
      setNote('');
      setTarget(null);
      onPaid();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Payment failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (showReceive) {
    return (
      <div className="col fade-in">
        <section className="card">
          <div className="card-hd">
            <h2 style={{ fontSize: 14 }}>Let them scan this</h2>
            <span className="eyebrow">receive</span>
          </div>
          <div className="card-bd col" style={{ gap: 12 }}>
            <QrCode value={me.payCode} />
            <div className="center mono" style={{ fontSize: 22, letterSpacing: '0.3em' }}>
              {me.payCode}
            </div>
            <p className="muted center" style={{ fontSize: 13 }}>
              Or read the four characters out loud — either way works.
            </p>
            {moneySet.denominations.length > 0 && (
              <div className="note-strip" style={{ justifyContent: 'center' }}>
                {moneySet.denominations.slice(0, 3).map((note) => (
                  <MoneyNote key={note.value} note={note} width={92} name={moneySet.name.toUpperCase()} />
                ))}
              </div>
            )}
            <button className="btn ghost wide" type="button" onClick={() => setShowReceive(false)}>
              Back to paying
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!target) {
    return (
      <div className="col fade-in">
        <div className="split">
          <button className="btn ghost" type="button" aria-pressed={scanning} onClick={() => setScanning((v) => !v)}>
            {scanning ? 'Stop camera' : 'Scan a code'}
          </button>
          <button className="btn ghost" type="button" onClick={() => setShowReceive(true)}>
            Show my code
          </button>
        </div>

        {scanning && (
          <QrScanner
            onClose={() => setScanning(false)}
            onResult={(text) => {
              setScanning(false);
              findByCode(text);
            }}
          />
        )}

        <section className="card">
          <div className="card-hd">
            <h2 style={{ fontSize: 14 }}>Pay who?</h2>
            <span className="eyebrow">tap to choose</span>
          </div>
          <div className="card-bd col" style={{ gap: 8 }}>
            {others.map((player) => (
              <button key={player.id} className="payee" type="button" onClick={() => setTarget(player.id)}>
                <span className="tok" aria-hidden="true">
                  {player.tokenEmoji}
                </span>
                <span className="grow" style={{ fontWeight: 600 }}>
                  {player.name}
                </span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
                  {player.payCode}
                </span>
              </button>
            ))}
            <button className="payee" type="button" onClick={() => setTarget('BANK')}>
              <span className="tok" aria-hidden="true">
                🏦
              </span>
              <span className="grow" style={{ fontWeight: 600 }}>
                The Bank
              </span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
                BANK
              </span>
            </button>
            {state.game.freeParkingRule && (
              <button className="payee" type="button" onClick={() => setTarget('FREE_PARKING')}>
                <span className="tok" aria-hidden="true">
                  🅿️
                </span>
                <span className="grow" style={{ fontWeight: 600 }}>
                  Free Parking pot
                </span>
                <span className="money">{money(state.game.freeParkingPot)}</span>
              </button>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-bd col" style={{ gap: 8 }}>
            <form
              className="col"
              style={{ gap: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                findByCode(typedCode);
              }}
            >
              <label className="field">
                Know their code? Type it
                <input
                  className="input code"
                  placeholder="XXXX"
                  maxLength={6}
                  autoComplete="off"
                  value={typedCode}
                  onChange={(e) => setTypedCode(e.target.value.toUpperCase())}
                />
              </label>
              <button className="btn ghost wide" type="submit" disabled={typedCode.trim().length < 4}>
                Find player
              </button>
            </form>
          </div>
        </section>
      </div>
    );
  }

  return (
    <form
      className="col fade-in"
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
    >
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn ghost sm" type="button" onClick={() => setTarget(null)}>
          <span aria-hidden="true">←</span> Change
        </button>
        <span className="eyebrow">paying {targetLabel}</span>
      </div>

      <div className="amount-display" aria-hidden="true">
        {amount ? money(value) : money(0)}
      </div>
      <label className="sr-only" htmlFor="pay-amount">
        Amount to pay {targetLabel}
      </label>
      <input
        id="pay-amount"
        className="sr-only"
        inputMode="numeric"
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
      />
      <p className="muted center" style={{ fontSize: 13, marginTop: -8 }}>
        you have {money(me.balance)}
      </p>

      <div className="row" style={{ flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {quickAmounts(state.game.passGoAmount).map((quick) => (
          <button key={quick} className="chip" type="button" onClick={() => setAmount(String(quick))}>
            {money(quick)}
          </button>
        ))}
      </div>

      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((key) => (
          <button key={key} type="button" onClick={() => press(key)}>
            {key}
          </button>
        ))}
        <button type="button" onClick={() => press('del')} aria-label="Delete the last digit">
          <span aria-hidden="true">⌫</span>
        </button>
      </div>

      <label className="field">
        What’s it for?
        <input
          className="input"
          placeholder="Rent on Mumbai, a trade, a favour…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={80}
        />
      </label>

      <button className="btn wide" type="submit" disabled={busy || !valid}>
        {busy ? 'Sending…' : `Pay ${money(value || 0)} to ${targetLabel}`}
      </button>
    </form>
  );
}
