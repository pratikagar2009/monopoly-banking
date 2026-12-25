import type { ReactNode } from 'react';
import type { Txn } from '../api/types';
import { fullTime, timeOfDay } from '../lib';

/** One line of history. The banker's ledger and a player's own history differ only at the ends. */
export function TxnRow({ txn, text, icon, children }: { txn: Txn; text: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <li className={txn.reversed ? 'reversed' : undefined}>
      {icon}
      <span className="grow">
        {text}
        <span className="sub">
          <span className="sr-only">{fullTime(txn.createdAt)}</span>
          <span aria-hidden="true">{timeOfDay(txn.createdAt)}</span>
          {txn.reversed ? ' · undone' : ''}
        </span>
      </span>
      {children}
    </li>
  );
}
