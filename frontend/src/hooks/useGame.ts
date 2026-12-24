import { useCallback, useEffect, useRef, useState } from 'react';
import { Client, type IMessage } from '@stomp/stompjs';
import { api } from '../api/client';
import { setCurrency } from '../lib';
import type { GameState } from '../api/types';

/**
 * Loads a game once over REST, then keeps it live: the server pushes the whole
 * state to /topic/game/{code} after every change anyone makes.
 */
export function useGame(code: string | undefined) {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const clientRef = useRef<Client | null>(null);

  /** Keep every money label on this table in the table's own currency. */
  const accept = useCallback((next: GameState) => {
    setCurrency(next.game.currencySymbol);
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
    if (!code) {
      setError('That link has no room code in it.');
      setLoading(false);
      return;
    }
    try {
      accept(await api.gameState(code));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the table.');
    } finally {
      setLoading(false);
    }
  }, [code, accept]);

  useEffect(() => {
    // No code means no table — say so rather than spinning for ever.
    if (!code) {
      setError('That link has no room code in it.');
      setLoading(false);
      return;
    }

    setLoading(true);
    refresh();

    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const client = new Client({
      brokerURL: `${scheme}://${window.location.host}/ws`,
      reconnectDelay: 2500,
      onConnect: () => {
        setLive(true);
        client.subscribe(`/topic/game/${code.toUpperCase()}`, (message: IMessage) => {
          try {
            accept(JSON.parse(message.body) as GameState);
          } catch {
            /* ignore a malformed frame and wait for the next one */
          }
        });
      },
      onWebSocketClose: () => setLive(false),
      onStompError: () => setLive(false),
    });

    try {
      client.activate();
      clientRef.current = client;
    } catch {
      // Live updates are a bonus; the table still works over REST without them.
      setLive(false);
    }

    return () => {
      client.deactivate().catch(() => undefined);
      clientRef.current = null;
    };
  }, [code, refresh, accept]);

  /** Wrap a mutation so its response updates the local view immediately. */
  const apply = useCallback(
    async (action: Promise<GameState>) => {
      const next = await action;
      accept(next);
      return next;
    },
    [accept],
  );

  return { state, error, loading, live, refresh, apply, setState: accept };
}

export type GameHook = ReturnType<typeof useGame>;
