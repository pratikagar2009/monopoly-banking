import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PayLogo } from './PayLogo';

export function AppBar({ right }: { right?: ReactNode }) {
  const { user, signOut } = useAuth();
  return (
    <header className="appbar">
      <Link to={user ? '/lobby' : '/'} className="logo" aria-label="Banker’s Table, home">
        <PayLogo size={30} />
        <span className={right ? 'logo-text hide-sm' : 'logo-text'}>Banker’s Table</span>
      </Link>
      <div className="row wrap">
        {right}
        {user && (
          <>
            <span className="row hide-sm">
              {user.avatarUrl ? (
                <img className="avatar" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="tok" aria-hidden="true">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="user-name">{user.name}</span>
            </span>
            <button className="btn quiet sm" type="button" onClick={signOut}>
              Sign out
            </button>
          </>
        )}
      </div>
    </header>
  );
}

/** Room code and connection state, the same on both game screens. */
export function TableStatus({ code, live }: { code: string; live: boolean }) {
  return (
    <span className="chip" title="Room code: players type this to join">
      <span className={`dot ${live ? 'on' : ''}`} aria-hidden="true" />
      <span className="sr-only">Room code </span>
      <b className="mono">{code}</b>
      <span className={live ? 'sr-only' : undefined}>{live ? 'live' : 'offline'}</span>
    </span>
  );
}
