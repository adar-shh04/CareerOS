-- Hand-arranged order of applications within a board column.
--
-- Non-destructive and additive: one nullable column. NULL means the card has
-- not been placed by hand since it entered its column; such cards are shown
-- first, most recently updated first. No existing data is rewritten.

ALTER TABLE "applications" ADD COLUMN "board_position" INTEGER;
