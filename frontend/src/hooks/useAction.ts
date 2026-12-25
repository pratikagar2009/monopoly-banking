import { useCallback, useState } from 'react';
import { useToast } from '../components/Toaster';

/**
 * Runs one request at a time: `busy` while it is out, a toast when it lands, and the
 * server's own words when it fails. Resolves to null on failure, so callers only
 * handle the happy path.
 */
export function useAction() {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async <T,>(request: () => Promise<T>, success?: string): Promise<T | null> => {
      setBusy(true);
      try {
        const result = await request();
        if (success) notify(success);
        return result;
      } catch (e) {
        notify(e instanceof Error ? e.message : 'That did not go through.', 'error');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notify],
  );

  return { busy, run };
}
