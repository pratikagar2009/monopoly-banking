import { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import { AppBar, TableStatus } from '../components/AppBar';
import { Amount, CashPiles, NoteTray } from '../components/Cash';
import { Icon, type IconName } from '../components/Icons';
import { QrCode } from '../components/QrCode';
import { ClickSpark, SpotlightCard } from '../reactbits';
import { toNotes, tokensFor, useMoney, type Token } from '../money';
import { useToast } from '../components/Toaster';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import type { GameHook } from '../hooks/useGame';
import type { Player } from '../api/types';
import { describeTxn, fullTime, money, quickAmounts, timeOfDay } from '../lib';

// The camera library is most of the bundle and few people open it, so it loads on demand.
const QrScanner = lazy(() => import('../components/QrScanner').then((m) => ({ default: m.QrScanner })));

type Tab = 'wallet' | 'pay' | 'history';
type PayStart = 'choose' | 'scan' | 'receive';

const TAB_LABEL: Record<Tab, string> = {
  wallet: 'Wallet',
  pay: 'Pay',
  history: 'History',
};

const TAB_ICON: Record<Tab, IconName> = { wallet: 'wallet', pay: 'send', history: 'history' };

/** Lets the stylesheet shrink a long amount to fit one line of a phone. */
const fit = (amount: number) => ({ '--len': money(amount).length }) as React.CSSProperties;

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
  const [payStart, setPayStart] = useState<PayStart>('choose');
  const moneySet = useMoney();
  const tokens = useMemo(
    () => tokensFor(moneySet.denominations, state.game.passGoAmount),
    [moneySet.denominations, state.game.passGoAmount],
  );

  function openPay(start: PayStart) {
    setPayStart(start);
    setTab('pay');
  }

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
          <h1>You aren’t at this table.</h1>
          <p className="muted">Ask the banker for the room code and join from your tables.</p>
          <a className="btn" href="/lobby">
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
          <>
            <TableStatus code={state.game.code} live={game.live} />
            {canSwitchBack && (
              <button className="btn quiet sm" type="button" onClick={onSwitchView}>
                Banker view
              </button>
            )}
          </>
        }
      />

      <main id="main" className="player-shell">
        <h1 className="sr-only">
          Your wallet at room {state.game.code} — {TAB_LABEL[tab]}
        </h1>
        {ended && <div className="banner info">This game has finished. Balances are final.</div>}

        {tab === 'wallet' && (
          <div className="col gap-lg fade-in">
            <section className="balance" aria-labelledby="balance-label">
              <p id="balance-label" className="muted">
                {me.name}’s wallet
              </p>
              <div className="balance-amt" style={fit(me.balance)} role="status" aria-live="polite">
                <Amount value={me.balance} />
              </div>
            </section>

            <div className="actions">
              <button type="button" disabled={ended} onClick={() => openPay('choose')}>
                <span className="action-disc primary">
                  <Icon name="send" size={22} />
                </span>
                Pay
              </button>
              <button type="button" disabled={ended} onClick={() => openPay('scan')}>
                <span className="action-disc">
                  <Icon name="scan" size={22} />
                </span>
                Scan
              </button>
              <button type="button" disabled={ended} onClick={() => openPay('receive')}>
                <span className="action-disc">
                  <Icon name="receive" size={22} />
                </span>
                Receive
              </button>
            </div>

            {tokens.length > 0 && (
              <SpotlightCard className="card" spotlightColor="#c6b8e6">
                <h2>Your cash</h2>
                <CashPiles amount={me.balance} tokens={tokens} empty="Your wallet is empty." />
              </SpotlightCard>
            )}

            <section className="card">
              <h2>At the table</h2>
              <ul className="rows">
                {state.players.map((player) => (
                  <li key={player.id}>
                    <span className="tok" aria-hidden="true">
                      {player.tokenEmoji}
                    </span>
                    <span className="grow">
                      {player.name}
                      <span className="muted">
                        {player.id === me.id ? ' (you)' : ''}
                        {player.banker ? ' · banker' : ''}
                      </span>
                    </span>
                    <span className="money">{money(player.balance)}</span>
                  </li>
                ))}
                <li>
                  <span className="tok" aria-hidden="true">
                    <Icon name="bank" size={16} />
                  </span>
                  <span className="grow">Bank vault</span>
                  <span className="money">{money(state.game.bankBalance)}</span>
                </li>
                {state.game.freeParkingRule && (
                  <li>
                    <span className="tok" aria-hidden="true">
                      <Icon name="parking" size={16} />
                    </span>
                    <span className="grow">Free Parking pot</span>
                    <span className="money">{money(state.game.freeParkingPot)}</span>
                  </li>
                )}
              </ul>
            </section>
          </div>
        )}

        {tab === 'pay' && (
          <PayTab
            key={payStart}
            start={payStart}
            tokens={tokens}
            me={me}
            others={state.players.filter((p) => p.id !== me.id)}
            game={game}
            onPaid={() => setTab('history')}
          />
        )}

        {tab === 'history' && (
          <div className="col fade-in">
            <h2 className="page-title">History</h2>
            <section className="card">
              {myTxns.length === 0 && <p className="muted small">Nothing has moved yet.</p>}
              <ul className="rows">
                {myTxns.map((txn) => {
                  const { delta, text } = describeTxn(txn, me.id);
                  const incoming = delta >= 0;
                  return (
                    <li key={txn.id} className={txn.reversed ? 'reversed' : undefined}>
                      <span className={`tok ${incoming ? 'in' : 'out'}`} aria-hidden="true">
                        <Icon name={incoming ? 'receive' : 'send'} size={16} />
                      </span>
                      <span className="grow">
                        {text}
                        <span className="sub">
                          <span className="sr-only">{fullTime(txn.createdAt)}</span>
                          <span aria-hidden="true">{timeOfDay(txn.createdAt)}</span>
                          {txn.reversed ? ' · undone' : ''}
                        </span>
                      </span>
                      <span className={`money ${incoming ? 'pos' : 'neg'}`}>
                        {incoming ? '+' : '−'}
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

      <nav className="dock" aria-label="Your wallet">
        {(Object.keys(TAB_LABEL) as Tab[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            disabled={name === 'pay' && ended}
            onClick={() => (name === 'pay' ? openPay('choose') : setTab(name))}
          >
            <Icon name={TAB_ICON[name]} />
            {TAB_LABEL[name]}
          </button>
        ))}
      </nav>
    </>
  );
}

// ------------------------------------------------------------------- pay tab

function PayTab({
  start,
  tokens,
  me,
  others,
  game,
  onPaid,
}: {
  start: PayStart;
  tokens: Token[];
  me: Player;
  others: Player[];
  game: GameHook;
  onPaid: () => void;
}) {
  const { notify } = useToast();
  const state = game.state!;
  const [target, setTarget] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  /** Notes put down one by one. Null once the amount was typed, when the fewest notes are shown instead. */
  const [laid, setLaid] = useState<Record<number, number> | null>(null);
  const [mode, setMode] = useState<'notes' | 'keypad'>(tokens.length > 0 ? 'notes' : 'keypad');
  const [note, setNote] = useState('');
  const [scanning, setScanning] = useState(start === 'scan');
  const [typedCode, setTypedCode] = useState('');
  const [showReceive, setShowReceive] = useState(start === 'receive');
  const [busy, setBusy] = useState(false);

  const targetLabel = useMemo(() => {
    if (target === 'BANK') return 'The Bank';
    if (target === 'FREE_PARKING') return 'Free Parking';
    return others.find((p) => p.id === target)?.name ?? '';
  }, [target, others]);

  const value = Number(amount);
  const affordable = value <= me.balance;
  const valid = Number.isFinite(value) && value > 0 && affordable;

  const picked = laid
    ? tokens.filter((t) => laid[t.value]).map((note) => ({ note, count: laid[note.value] }))
    : toNotes(value, tokens);

  function lay(token: Token, by: 1 | -1) {
    if (by === 1 && value + token.value > me.balance) return;
    const next = Object.fromEntries(picked.map(({ note, count }) => [note.value, count]));
    next[token.value] = Math.max(0, (next[token.value] ?? 0) + by);
    // Change left over from a typed amount may not be a tray note, so total the pile itself.
    const known = new Set(tokens.map((t) => t.value));
    setLaid(Object.keys(next).every((v) => known.has(Number(v))) ? next : null);
    setAmount(String(value + by * token.value));
  }

  function type(next: string) {
    setLaid(null);
    setAmount(next);
  }

  function press(key: string) {
    setLaid(null);
    setAmount((current) => {
      if (key === 'del') return current.slice(0, -1);
      const next = `${current}${key}`.replace(/^0+(?=\d)/, '');
      return next.length > 9 ? current : next;
    });
  }

  const stopScanning = useCallback(() => setScanning(false), []);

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
      type('');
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
      <section className="col gap-lg receive fade-in">
        <h2 className="page-title">Get paid</h2>
        <p className="muted">Let them scan this, or read them the code.</p>
        <QrCode value={me.payCode} />
        <p className="paycode mono">{me.payCode}</p>
        <button className="btn quiet" type="button" onClick={() => setShowReceive(false)}>
          Pay someone instead
        </button>
      </section>
    );
  }

  if (!target) {
    return (
      <div className="col gap-lg fade-in">
        <h2 className="page-title">Pay who?</h2>

        {scanning && (
          <Suspense fallback={<div className="scanner-box" />}>
            <QrScanner
              onClose={stopScanning}
              onResult={(text) => {
                setScanning(false);
                findByCode(text);
              }}
            />
          </Suspense>
        )}

        <div className="list">
          {others.map((player) => (
            <button key={player.id} className="payee" type="button" onClick={() => setTarget(player.id)}>
              <span className="tok" aria-hidden="true">
                {player.tokenEmoji}
              </span>
              <b className="grow">{player.name}</b>
              <span className="mono muted">{player.payCode}</span>
            </button>
          ))}
          <button className="payee" type="button" onClick={() => setTarget('BANK')}>
            <span className="tok" aria-hidden="true">
              <Icon name="bank" size={16} />
            </span>
            <b className="grow">The Bank</b>
          </button>
          {state.game.freeParkingRule && (
            <button className="payee" type="button" onClick={() => setTarget('FREE_PARKING')}>
              <span className="tok" aria-hidden="true">
                <Icon name="parking" size={16} />
              </span>
              <b className="grow">Free Parking pot</b>
              <span className="money">{money(state.game.freeParkingPot)}</span>
            </button>
          )}
        </div>

        {!scanning && (
          <button className="btn quiet wide" type="button" onClick={() => setScanning(true)}>
            <Icon name="scan" /> Scan a code
          </button>
        )}

        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            findByCode(typedCode);
          }}
        >
          <label className="field grow">
            Or type their code
            <input
              className="input code"
              placeholder="XXXX"
              maxLength={6}
              autoComplete="off"
              value={typedCode}
              onChange={(e) => setTypedCode(e.target.value.toUpperCase())}
            />
          </label>
          <button className="btn quiet" type="submit" disabled={typedCode.trim().length < 4}>
            Find
          </button>
        </form>
      </div>
    );
  }

  return (
    <form
      className="col composing fade-in"
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
    >
      <div className="pay-head">
        <button className="btn quiet icon" type="button" onClick={() => setTarget(null)} aria-label="Choose someone else">
          <Icon name="back" />
        </button>
        <h2>Pay {targetLabel}</h2>
        {tokens.length > 0 && (
          <div className="segmented" role="group" aria-label="How to enter the amount">
            <button type="button" aria-pressed={mode === 'notes'} onClick={() => setMode('notes')}>
              Notes
            </button>
            <button type="button" aria-pressed={mode === 'keypad'} onClick={() => setMode('keypad')}>
              Keypad
            </button>
          </div>
        )}
      </div>

      <div className={`amount-display ${affordable ? '' : 'over'}`} style={fit(value)} aria-hidden="true">
        <Amount value={value} />
      </div>
      <p className="center muted small" role="status">
        {affordable ? `${money(me.balance - value)} left in your wallet` : `You only have ${money(me.balance)}`}
      </p>

      {mode === 'notes' ? (
        <NoteTray tokens={tokens} picked={picked} limit={me.balance - value} onAdd={(t) => lay(t, 1)} onRemove={(t) => lay(t, -1)} />
      ) : (
        <>
          <label className="sr-only" htmlFor="pay-amount">
            Amount to pay {targetLabel}
          </label>
          <input
            id="pay-amount"
            className="sr-only"
            inputMode="numeric"
            value={amount}
            onChange={(e) => type(e.target.value.replace(/\D/g, '').slice(0, 9))}
          />
          <div className="row wrap center-row">
            {quickAmounts(state.game.passGoAmount).map((quick) => (
              <button key={quick} className="chip" type="button" onClick={() => type(String(quick))}>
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
              <Icon name="erase" size={24} />
            </button>
          </div>
        </>
      )}

      <label className="field">
        What’s it for? (optional)
        <input
          className="input"
          placeholder="Rent on Mumbai"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={80}
        />
      </label>

      <ClickSpark sparkColor={['#f6bc45', '#7fd0e8', '#c6b8e6']} sparkCount={14} sparkRadius={34} disabled={!valid}>
        <button className="btn wide big" type="submit" disabled={busy || !valid}>
          {busy ? 'Sending…' : value > 0 ? `Pay ${money(value)}` : 'Pay'}
        </button>
      </ClickSpark>
    </form>
  );
}
