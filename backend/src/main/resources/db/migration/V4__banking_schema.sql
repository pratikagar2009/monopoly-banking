-- The whole schema: accounts, tables, seats, and the ledger.
--
-- Everything is IF NOT EXISTS because this replaces the migrations before it. A new database
-- is built from here; one that already has these tables keeps them, and all its data, untouched.

CREATE TABLE IF NOT EXISTS app_user (
    id           UUID PRIMARY KEY,
    google_sub   VARCHAR(128) UNIQUE,
    email        VARCHAR(320) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    avatar_url   VARCHAR(512),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_user_email ON app_user (lower(email));

CREATE TABLE IF NOT EXISTS game (
    id                UUID PRIMARY KEY,
    code              VARCHAR(6) NOT NULL UNIQUE,
    name              VARCHAR(80) NOT NULL,
    status            VARCHAR(16) NOT NULL,      -- ACTIVE | ENDED
    bank_balance      BIGINT NOT NULL,
    starting_balance  BIGINT NOT NULL,
    pass_go_amount    BIGINT NOT NULL,
    free_parking_pot  BIGINT NOT NULL DEFAULT 0,
    free_parking_rule BOOLEAN NOT NULL DEFAULT FALSE,
    banker_user_id    UUID NOT NULL REFERENCES app_user (id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at          TIMESTAMPTZ,
    currency_symbol   VARCHAR(8) NOT NULL DEFAULT 'M'
);

CREATE TABLE IF NOT EXISTS player (
    id           UUID PRIMARY KEY,
    game_id      UUID NOT NULL REFERENCES game (id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES app_user (id),
    display_name VARCHAR(120) NOT NULL,
    avatar_url   VARCHAR(512),
    token_emoji  VARCHAR(16) NOT NULL,
    pay_code     VARCHAR(8) NOT NULL,
    balance      BIGINT NOT NULL,
    is_banker    BOOLEAN NOT NULL DEFAULT FALSE,
    bankrupt     BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_player_per_game UNIQUE (game_id, user_id),
    CONSTRAINT uq_paycode_per_game UNIQUE (game_id, pay_code)
);
CREATE INDEX IF NOT EXISTS idx_player_game ON player (game_id);
CREATE INDEX IF NOT EXISTS idx_player_user ON player (user_id);

CREATE TABLE IF NOT EXISTS txn (
    id              UUID PRIMARY KEY,
    game_id         UUID NOT NULL REFERENCES game (id) ON DELETE CASCADE,
    seq             BIGSERIAL NOT NULL,
    from_kind       VARCHAR(16) NOT NULL,     -- PLAYER | BANK | FREE_PARKING
    from_player_id  UUID REFERENCES player (id) ON DELETE SET NULL,
    to_kind         VARCHAR(16) NOT NULL,
    to_player_id    UUID REFERENCES player (id) ON DELETE SET NULL,
    amount          BIGINT NOT NULL CHECK (amount > 0),
    reason          VARCHAR(32) NOT NULL,     -- see TxnReason
    note            VARCHAR(160),
    actor_user_id   UUID REFERENCES app_user (id),
    reverses_txn_id UUID REFERENCES txn (id),
    reversed        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_txn_game_seq ON txn (game_id, seq DESC);
CREATE INDEX IF NOT EXISTS idx_txn_from ON txn (from_player_id);
CREATE INDEX IF NOT EXISTS idx_txn_to ON txn (to_player_id);
