import type { AuthConfig, AuthResponse, Game, GameState, MoneySet, User } from './types';

const TOKEN_KEY = 'bankers-table.token';

/**
 * Every request gets a deadline. Without one, a server that accepts the connection and
 * then goes quiet leaves the promise pending for ever — which is exactly how the app
 * used to get stuck on a loading spinner with no way out but a refresh.
 */
const TIMEOUT_MS = 12_000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null; // private window, or site data blocked
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* the session still works, it just won't survive a refresh */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new ApiError('The server took too long to answer. Check it is running, then try again.', 408);
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  } finally {
    window.clearTimeout(timer);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: { error?: string } | null = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    // A proxy or an error page answered with something that isn't JSON.
    if (response.ok) throw new ApiError('The server sent a reply the app could not read.', 502);
  }

  if (!response.ok) {
    const message = payload?.error ?? `Request failed (${response.status})`;
    if (response.status === 401) {
      tokenStore.clear();
    }
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export const api = {
  authConfig: () => request<AuthConfig>('/auth/config'),
  googleLogin: (credential: string) => request<AuthResponse>('/auth/google', { method: 'POST', body: { credential } }),
  devLogin: (name: string, email?: string) => request<AuthResponse>('/auth/dev', { method: 'POST', body: { name, email } }),
  me: () => request<User>('/auth/me'),

  money: () => request<MoneySet>('/money'),
  myGames: () => request<Game[]>('/games'),

  createGame: (body: {
    name?: string;
    startingBalance?: number;
    bankBalance?: number;
    passGoAmount?: number;
    freeParkingRule?: boolean;
    currencySymbol?: string;
    tokenEmoji?: string;
  }) => request<GameState>('/games', { method: 'POST', body }),

  joinGame: (code: string, tokenEmoji?: string) =>
    request<GameState>('/games/join', { method: 'POST', body: { code, tokenEmoji } }),

  gameState: (code: string) => request<GameState>(`/games/${code}`),

  transfer: (code: string, body: { from: string; to: string; amount: number; reason?: string; note?: string }) =>
    request<GameState>(`/games/${code}/transfers`, { method: 'POST', body }),

  passGo: (code: string, playerId: string) =>
    request<GameState>(`/games/${code}/players/${playerId}/pass-go`, { method: 'POST' }),

  setBankrupt: (code: string, playerId: string, value: boolean) =>
    request<GameState>(`/games/${code}/players/${playerId}/bankrupt?value=${value}`, { method: 'POST' }),

  collectFreeParking: (code: string, playerId: string) =>
    request<GameState>(`/games/${code}/free-parking/${playerId}`, { method: 'POST' }),

  undo: (code: string, txnId: string) =>
    request<GameState>(`/games/${code}/transactions/${txnId}/undo`, { method: 'POST' }),

  endGame: (code: string) => request<GameState>(`/games/${code}/end`, { method: 'POST' }),
};
