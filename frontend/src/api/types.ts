export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface AuthResponse {
  token: string;
  expiresInSeconds: number;
  user: User;
}

export interface AuthConfig {
  googleClientId: string;
  googleEnabled: boolean;
  devLoginEnabled: boolean;
}

export interface Game {
  id: string;
  code: string;
  name: string;
  status: 'LOBBY' | 'ACTIVE' | 'ENDED';
  bankBalance: number;
  startingBalance: number;
  passGoAmount: number;
  freeParkingPot: number;
  freeParkingRule: boolean;
  /** What this table calls its money — "M", "₹", "$", anything the banker typed. */
  currencySymbol: string;
  bankerUserId: string;
  createdAt: string;
}

export interface Player {
  id: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  tokenEmoji: string;
  payCode: string;
  balance: number;
  banker: boolean;
  bankrupt: boolean;
}

export interface Party {
  kind: 'PLAYER' | 'BANK' | 'FREE_PARKING';
  playerId: string | null;
  label: string;
}

export interface Txn {
  id: string;
  seq: number;
  from: Party;
  to: Party;
  amount: number;
  reason: string;
  /** What the money was for, in the payer's own words. This is where "rent on Mumbai" lives now. */
  note: string | null;
  reversed: boolean;
  createdAt: string;
}

export interface GameState {
  game: Game;
  players: Player[];
  transactions: Txn[];
}

export interface Denomination {
  value: number;
  count: number;
  paper: string;
  ink: string;
  short: string;
}

/** The money this server deals in — the defaults a new table opens with. */
export interface MoneySet {
  id: string;
  name: string;
  note: string;
  symbol: string;
  startingCash: number;
  passGo: number;
  bankFloat: number;
  denominations: Denomination[];
}
