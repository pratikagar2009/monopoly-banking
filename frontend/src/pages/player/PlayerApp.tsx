import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppBar, TableStatus } from '../../components/AppBar';
import { Icon, type IconName } from '../../components/Icons';
import { StopPage } from '../../components/StopPage';
import { useAuth } from '../../auth/AuthContext';
import type { TableProps } from '../../hooks/useGame';
import { useTokens } from '../../money';
import { HistoryTab } from './HistoryTab';
import { PayTab, type PayStart } from './PayTab';
import { WalletTab } from './WalletTab';

type Tab = 'wallet' | 'pay' | 'history';

const TABS: { name: Tab; label: string; icon: IconName }[] = [
  { name: 'wallet', label: 'Wallet', icon: 'wallet' },
  { name: 'pay', label: 'Pay', icon: 'send' },
  { name: 'history', label: 'History', icon: 'history' },
];

export function PlayerApp({
  state,
  live,
  onChange,
  canSwitchBack,
  onSwitchView,
}: TableProps & { canSwitchBack: boolean; onSwitchView: () => void }) {
  const { user } = useAuth();
  const me = state.players.find((p) => p.userId === user?.id);
  const tokens = useTokens(state.game.passGoAmount);
  const [tab, setTab] = useState<Tab>('wallet');
  const [payStart, setPayStart] = useState<PayStart>('choose');

  function openPay(start: PayStart) {
    setPayStart(start);
    setTab('pay');
  }

  if (!me) {
    return (
      <>
        <AppBar />
        <StopPage eyebrow="Not seated" title="You aren’t at this table." alert>
          <p className="muted">Ask the banker for the room code and join from your tables.</p>
          <Link className="btn" to="/lobby">
            Back to your tables
          </Link>
        </StopPage>
      </>
    );
  }

  const ended = state.game.status === 'ENDED';

  return (
    <>
      <AppBar
        right={
          <>
            <TableStatus code={state.game.code} live={live} />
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
          Your wallet at room {state.game.code} — {TABS.find((t) => t.name === tab)?.label}
        </h1>
        {ended && <div className="banner info">This game has finished. Balances are final.</div>}

        {tab === 'wallet' && <WalletTab me={me} state={state} tokens={tokens} onPay={openPay} />}
        {tab === 'pay' && (
          <PayTab
            key={payStart}
            start={payStart}
            me={me}
            state={state}
            tokens={tokens}
            onPaid={(next) => {
              onChange(next);
              setTab('history');
            }}
          />
        )}
        {tab === 'history' && <HistoryTab me={me} transactions={state.transactions} />}
      </main>

      <nav className="dock" aria-label="Your wallet">
        {TABS.map(({ name, label, icon }) => (
          <button
            key={name}
            type="button"
            aria-current={tab === name ? 'page' : undefined}
            disabled={name === 'pay' && ended}
            onClick={() => (name === 'pay' ? openPay('choose') : setTab(name))}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
