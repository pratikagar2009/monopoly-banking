import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PayLogo } from './PayLogo';

export function AppBar({ right }: { right?: ReactNode }) {
  const { user, signOut } = useAuth();
  return (
    <>
      <div className="rule-strip" aria-hidden="true" />
      <header className="appbar">
        <Link to={user ? '/lobby' : '/'} className="logo" style={{ textDecoration: 'none' }}>
          <PayLogo size={26} />
          <span>BANKER&rsquo;S TABLE</span>
        </Link>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          {right}
          {user && (
            <div className="row" style={{ gap: 8 }}>
              {user.avatarUrl ? (
                <img className="avatar" src={user.avatarUrl} alt="" />
              ) : (
                <span className="tok" aria-hidden="true">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span style={{ fontSize: 14, fontWeight: 600 }}>{user.name}</span>
              <button className="btn ghost sm" type="button" onClick={signOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
