import { Icon } from '../../components/Icons';
import { TxnRow } from '../../components/TxnRow';
import type { Txn } from '../../api/types';
import { describeTxn, money } from '../../lib';

export function LedgerPanel({
  transactions,
  disabled,
  onUndo,
}: {
  transactions: Txn[];
  disabled: boolean;
  onUndo: (txn: Txn) => void;
}) {
  return (
    <section aria-labelledby="ledger-h">
      <h2 id="ledger-h" className="section-title">
        Ledger
      </h2>
      <div className="card ledger">
        {transactions.length === 0 && <p className="muted small">Nothing has moved yet.</p>}
        <ul className="rows">
          {transactions.map((txn) => {
            const { text } = describeTxn(txn, null);
            return (
              <TxnRow key={txn.id} txn={txn} text={text}>
                <span className="money">{money(txn.amount)}</span>
                {!txn.reversed && txn.reason !== 'REVERSAL' && (
                  <button
                    className="btn quiet icon"
                    type="button"
                    disabled={disabled}
                    title="Undo"
                    aria-label={`Undo: ${text}, ${money(txn.amount)}`}
                    onClick={() => onUndo(txn)}
                  >
                    <Icon name="undo" size={18} />
                  </button>
                )}
              </TxnRow>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
