-- The original leaderboard remains independent of replay-verified coursework.
CREATE TABLE studio_rooms (
  code TEXT PRIMARY KEY, title TEXT NOT NULL, scenario TEXT NOT NULL, version TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE studio_plans (
  id INTEGER PRIMARY KEY, room TEXT NOT NULL REFERENCES studio_rooms(code), attempt TEXT NOT NULL,
  team TEXT NOT NULL, reflection TEXT NOT NULL, turns TEXT NOT NULL, metrics TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(room, attempt)
);
CREATE INDEX studio_room_plans ON studio_plans(room,id);
