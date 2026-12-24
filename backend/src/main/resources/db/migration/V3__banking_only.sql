-- ---------------------------------------------------------------------------
-- Banking only: the title-deed layer is gone.
--
-- Property cards differ on every edition of the board, and photographing them into
-- the app was never worth the effort. What a payment was *for* now lives in the
-- note on the ledger row, which works on any board in any language.
--
-- Money is untouched: balances, the vault, the pot and every ledger row survive.
-- ---------------------------------------------------------------------------

-- Reasons that only made sense with deeds become plain transfers. The human-readable
-- note on each row already says what happened, so no history is lost.
UPDATE txn
   SET note   = COALESCE(NULLIF(note, ''), lower(replace(reason, '_', ' '))),
       reason = 'TRANSFER'
 WHERE reason IN ('BUY_PROPERTY', 'SELL_PROPERTY', 'MORTGAGE', 'UNMORTGAGE', 'BUILD', 'SELL_BUILDING');

ALTER TABLE txn DROP COLUMN card_code;

DROP TABLE IF EXISTS game_property;
DROP TABLE IF EXISTS property_card;

-- Each table now carries its own currency, so one server can bank for a classic board,
-- a Here & Now board in millions and a Junior board in ones.
ALTER TABLE game ADD COLUMN currency_symbol VARCHAR(8) NOT NULL DEFAULT 'M';
