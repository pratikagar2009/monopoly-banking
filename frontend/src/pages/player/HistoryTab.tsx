import { Disc } from '../../components/Disc';
import { Icon } from '../../components/Icons';
import { TxnRow } from '../../components/TxnRow';
import type { Player, Txn } from '../../api/types';
import { describeTxn, money } from '../../lib';

export function HistoryTab({ me, transactions }: { me: Player; transactions: Txn[] }) {
  const mine = transactions.filter((t) => t.from.playerId === me.id || t.to.playerId === me.id);
  return (
    <div className="col fade-in">
      <h2 className="page-title">History</h2>
      <section className="card">
        {mine.length === 0 && <p className="muted small">Nothing has moved yet.</p>}
        <ul className="rows">
          {mine.map((txn) => {
            const { delta, text } = describeTxn(txn, me.id);
            const incoming = delta >= 0;
            return (
              <TxnRow
                key={txn.id}
                txn={txn}
                text={text}
                icon={
                  <Disc tone={incoming ? 'in' : 'out'}>
                    <Icon name={incoming ? 'receive' : 'send'} size={16} />
                  </Disc>
                }
              >
                <span className={`money ${incoming ? 'pos' : 'neg'}`}>
                  {incoming ? '+' : '−'}
                  {money(Math.abs(delta))}
                </span>
              </TxnRow>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
