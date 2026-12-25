import { useCallback, useEffect, useState } from 'react';
import { Client, type IMessage } from '@stomp/stompjs';
import { api, tokenStore } from '../api/client';
import { setCurrency } from '../lib';
import type { GameState } from '../api/types';

/** What each screen at a table needs. */
export interface TableProps {
  state: GameState;
  /** False while the connection for live updates is down. */
  live: boolean;
  /** Show the state a request came back with, without waiting for the broadcast. */
  onChange: (next: GameState) => void;
}

/**
 * Loads a game over REST, then keeps it live: the server pushes the whole
 * state to /topic/game/{code} after every change anyone makes.
 */
export function useGame(code: string) {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const seated = state !== null;

  /** Keep every money label on this table in the table's own currency. */
  const accept = useCallback((next: GameState) => {
    setCurrency(next.game.currencySymbol);
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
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
    setLoading(true);
    setState(null);
    refresh();
  }, [refresh]);

  // The server only sends updates to people with a seat, so connect once the table has opened.
  useEffect(() => {
    if (!seated) return;

    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const client: Client = new Client({
      brokerURL: `${scheme}://${window.location.host}/ws`,
      reconnectDelay: 2500,
      beforeConnect: () => {
        client.connectHeaders = { Authorization: `Bearer ${tokenStore.get() ?? ''}` };
      },
      onConnect: () => {
        setLive(true);
        client.subscribe(`/topic/game/${code.toUpperCase()}`, (message: IMessage) => {
          try {
            accept(JSON.parse(message.body) as GameState);
          } catch {
            /* ignore a malformed frame and wait for the next one */
          }
        });
        // Catch up on anything that changed while we weren't listening.
        api.gameState(code).then(accept, () => undefined);
      },
      onWebSocketClose: () => setLive(false),
      onStompError: () => setLive(false),
    });

    try {
      client.activate();
    } catch {
      // Live updates are a bonus; the table still works over REST without them.
      setLive(false);
    }

    return () => {
      client.deactivate().catch(() => undefined);
    };
  }, [seated, code, accept]);

  return { state, error, loading, live, refresh, accept };
}
