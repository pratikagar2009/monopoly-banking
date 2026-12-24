-- ---------------------------------------------------------------------------
-- Banker's Table - Monopoly India banking system
-- ---------------------------------------------------------------------------

CREATE TABLE app_user (
    id           UUID PRIMARY KEY,
    google_sub   VARCHAR(128) UNIQUE,
    email        VARCHAR(320) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    avatar_url   VARCHAR(512),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_app_user_email ON app_user (lower(email));

-- Static board catalog, seeded by V2. Shared by every game.
CREATE TABLE property_card (
    code           VARCHAR(40) PRIMARY KEY,
    name           VARCHAR(80)  NOT NULL,
    kind           VARCHAR(16)  NOT NULL,  -- STREET | RAILROAD | UTILITY
    group_code     VARCHAR(24)  NOT NULL,  -- BROWN, LIGHT_BLUE, ... RAILROAD, UTILITY
    group_label    VARCHAR(40)  NOT NULL,
    color_hex      VARCHAR(9)   NOT NULL,
    board_position INT          NOT NULL UNIQUE,
    price          INT          NOT NULL,
    house_cost     INT          NOT NULL DEFAULT 0,
    mortgage_value INT          NOT NULL,
    rent_base      INT          NOT NULL DEFAULT 0,
    rent_1_house   INT          NOT NULL DEFAULT 0,
    rent_2_house   INT          NOT NULL DEFAULT 0,
    rent_3_house   INT          NOT NULL DEFAULT 0,
    rent_4_house   INT          NOT NULL DEFAULT 0,
    rent_hotel     INT          NOT NULL DEFAULT 0,
    rent_note      VARCHAR(240)
);

CREATE TABLE game (
    id                UUID PRIMARY KEY,
    code              VARCHAR(6) NOT NULL UNIQUE,
    name              VARCHAR(80) NOT NULL,
    status            VARCHAR(16) NOT NULL,      -- LOBBY | ACTIVE | ENDED
    bank_balance      BIGINT NOT NULL,
    starting_balance  BIGINT NOT NULL,
    pass_go_amount    BIGINT NOT NULL,
    free_parking_pot  BIGINT NOT NULL DEFAULT 0,
    free_parking_rule BOOLEAN NOT NULL DEFAULT FALSE,
    banker_user_id    UUID NOT NULL REFERENCES app_user (id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at          TIMESTAMPTZ
);

CREATE TABLE player (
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
CREATE INDEX idx_player_game ON player (game_id);

CREATE TABLE game_property (
    id              UUID PRIMARY KEY,
    game_id         UUID NOT NULL REFERENCES game (id) ON DELETE CASCADE,
    card_code       VARCHAR(40) NOT NULL REFERENCES property_card (code),
    owner_player_id UUID REFERENCES player (id) ON DELETE SET NULL,
    houses          INT NOT NULL DEFAULT 0,   -- 0..4, 5 = hotel
    mortgaged       BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_game_card UNIQUE (game_id, card_code),
    CONSTRAINT ck_houses CHECK (houses BETWEEN 0 AND 5)
);
CREATE INDEX idx_game_property_owner ON game_property (owner_player_id);

CREATE TABLE txn (
    id              UUID PRIMARY KEY,
    game_id         UUID NOT NULL REFERENCES game (id) ON DELETE CASCADE,
    seq             BIGSERIAL NOT NULL,
    from_kind       VARCHAR(16) NOT NULL,     -- PLAYER | BANK | FREE_PARKING
    from_player_id  UUID REFERENCES player (id) ON DELETE SET NULL,
    to_kind         VARCHAR(16) NOT NULL,
    to_player_id    UUID REFERENCES player (id) ON DELETE SET NULL,
    amount          BIGINT NOT NULL CHECK (amount > 0),
    reason          VARCHAR(32) NOT NULL,     -- TRANSFER | RENT | BUY_PROPERTY | PASS_GO | ...
    note            VARCHAR(160),
    card_code       VARCHAR(40) REFERENCES property_card (code),
    actor_user_id   UUID REFERENCES app_user (id),
    reverses_txn_id UUID REFERENCES txn (id),
    reversed        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_txn_game_seq ON txn (game_id, seq DESC);
CREATE INDEX idx_txn_from ON txn (from_player_id);
CREATE INDEX idx_txn_to ON txn (to_player_id);
