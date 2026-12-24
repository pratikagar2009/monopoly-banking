import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';

/** Google Identity Services button; falls back to a message when the token can't be used. */
export function GoogleButton({ onDone }: { onDone?: () => void }) {
  const { signInWithGoogle } = useAuth();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="col" style={{ gap: 8 }}>
      <GoogleLogin
        theme="outline"
        size="large"
        text="continue_with"
        shape="rectangular"
        onSuccess={async (response) => {
          try {
            if (!response.credential) throw new Error('Google did not return a credential.');
            await signInWithGoogle(response.credential);
            onDone?.();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Google sign-in failed.');
          }
        }}
        onError={() => setError('Google sign-in was cancelled or failed.')}
      />
      {error && <div className="banner error">{error}</div>}
    </div>
  );
}
