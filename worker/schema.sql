-- Jede Rückmeldung wird gespeichert (Sicherungskopie zusätzlich zur E-Mail).
CREATE TABLE IF NOT EXISTS rsvps (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  attending  INTEGER NOT NULL,           -- 1 = Zusage, 0 = Absage
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
