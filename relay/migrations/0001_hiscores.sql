-- The hiscores and kill history (12/05/2026; src/sql.ts): a copy, in D1, of what the Array's fights already show to
-- anyone. Fed by the Directory as each channel tells it a fight changed; nothing else reads or writes it. Every table
-- here can be dropped and seeded again from the pages (POST /admin/sql/seed) without losing anything.

-- The open list, as the Directory last worked it out: a fight counts only while its page is open (no watch code, not
-- friends-only, not an invite waiting). Rows for pages that close stay, with open = 0, so they can open again.
CREATE TABLE pages (
  channel    TEXT PRIMARY KEY,
  name       TEXT,                                   -- the player's name as the game shows it (null: not told yet)
  open       INTEGER NOT NULL CHECK (open IN (0, 1)),
  changed_at INTEGER NOT NULL                        -- unix ms
);

-- Each encounter shown to anyone. A fight hidden again or taken down is deleted; one trimmed from its page stays
-- (trimmed = 1): it happened, and its times still count.
CREATE TABLE fights (
  channel    TEXT    NOT NULL,
  id         TEXT    NOT NULL,
  boss       TEXT    NOT NULL,                       -- as feedBoss names it ("Phosani's Nightmare", "Zulrah")
  boss_key   TEXT    NOT NULL,                       -- bossKey(boss): what queries match on
  foe        TEXT    NOT NULL,
  label      TEXT    NOT NULL,
  started_at INTEGER NOT NULL,                       -- unix ms
  up_at      INTEGER NOT NULL,                       -- when it went up on the page, unix ms
  ticks      INTEGER NOT NULL,                       -- its length in game ticks (0.6 s)
  died       INTEGER NOT NULL CHECK (died IN (0, 1)),
  taken      INTEGER NOT NULL,                       -- damage on the player
  dealt      INTEGER NOT NULL,                       -- damage they dealt
  kc         INTEGER,                                -- the last kill count the game said in it
  trip_id    TEXT,                                   -- the trip it's part of (update 8)
  trip_no    INTEGER,
  trimmed    INTEGER NOT NULL DEFAULT 0 CHECK (trimmed IN (0, 1)),
  PRIMARY KEY (channel, id)
);
CREATE INDEX fights_by_boss ON fights (boss_key, started_at DESC);
CREATE INDEX fights_by_page ON fights (channel, started_at DESC);

-- The game's kill times in each fight ("Fight duration: 1:48"), in the order the recording gave them.
CREATE TABLE kill_times (
  channel    TEXT    NOT NULL,
  fight_id   TEXT    NOT NULL,
  n          INTEGER NOT NULL,                       -- 0, 1, ... within the fight
  boss       TEXT    NOT NULL,
  boss_key   TEXT    NOT NULL,
  team       TEXT    NOT NULL DEFAULT '',            -- a raid's team size as the game said it ("3 players", "solo"); '' for none
  seconds    REAL    NOT NULL,
  time       TEXT    NOT NULL,                       -- as the game wrote it
  pb         INTEGER NOT NULL CHECK (pb IN (0, 1)),
  by_outside INTEGER NOT NULL CHECK (by_outside IN (0, 1)), -- timed by Outside (no game line): never on the hiscores
  PRIMARY KEY (channel, fight_id, n),
  FOREIGN KEY (channel, fight_id) REFERENCES fights (channel, id) ON DELETE CASCADE
);
CREATE INDEX kill_times_board ON kill_times (boss_key, team, seconds) WHERE by_outside = 0;

-- The collection log slots the game said each fight added.
CREATE TABLE log_slots (
  channel    TEXT NOT NULL,
  fight_id   TEXT NOT NULL,
  item       TEXT NOT NULL,
  PRIMARY KEY (channel, fight_id, item),
  FOREIGN KEY (channel, fight_id) REFERENCES fights (channel, id) ON DELETE CASCADE
);
CREATE INDEX log_slots_by_item ON log_slots (item);
