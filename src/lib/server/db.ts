import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seedDemo } from "./seed";
import { seedReal } from "./seed-real";
import { EXP_SCHEMA, seedSampleExperiences } from "./experiences";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS pois (
  id TEXT PRIMARY KEY,
  cat TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  name_ar TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lng REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS help_requests (
  id INTEGER PRIMARY KEY,
  visitor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en',
  lat REAL,
  lng REAL,
  status TEXT NOT NULL DEFAULT 'open',
  helper_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  chat_id INTEGER REFERENCES chats(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
  source TEXT NOT NULL,
  source_id INTEGER NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (author_id, source, source_id)
);
CREATE INDEX IF NOT EXISTS reviews_target ON reviews(target_id);
CREATE INDEX IF NOT EXISTS reviews_place ON reviews(place_id);
CREATE TABLE IF NOT EXISTS phone_checks (
  code TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  roles TEXT NOT NULL DEFAULT '["visitor"]',
  approved INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  story TEXT NOT NULL DEFAULT '',
  story_lang TEXT NOT NULL DEFAULT 'ar',
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  hours TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '📍',
  source TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_aed INTEGER NOT NULL,
  icon TEXT NOT NULL DEFAULT '🛍️'
);
CREATE TABLE IF NOT EXISTS follows (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, place_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  place_id INTEGER NOT NULL REFERENCES places(id),
  visitor_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'new',
  note TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  total_aed INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price_aed INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY,
  a_id INTEGER NOT NULL REFERENCES users(id),
  b_id INTEGER NOT NULL REFERENCES users(id),
  place_id INTEGER REFERENCES places(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (a_id, b_id, place_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id),
  text TEXT NOT NULL,
  lang TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS messages_chat ON messages(chat_id, id);
CREATE TABLE IF NOT EXISTS translations (
  key TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  provider TEXT NOT NULL,
  in_tokens INTEGER NOT NULL DEFAULT 0,
  out_tokens INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/** Add columns that newer versions need to an older database file. */
function migrate(db: Database.Database) {
  const has = (table: string, col: string) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col);
  const add: [string, string, string][] = [
    ["users", "photo", "TEXT NOT NULL DEFAULT ''"],
    ["users", "bio", "TEXT NOT NULL DEFAULT ''"],
    ["users", "phone_verified", "INTEGER NOT NULL DEFAULT 0"],
    ["users", "id_verified", "TEXT NOT NULL DEFAULT ''"], // '' or how: 'uaepass'
    ["users", "uaepass_uuid", "TEXT NOT NULL DEFAULT ''"],
    ["reviews", "hidden", "INTEGER NOT NULL DEFAULT 0"], // 1 = hidden by the team
    ["reviews", "held", "TEXT NOT NULL DEFAULT ''"], // '' counted; 'new' or 'suspicious' = waits for the team
    ["users", "team_verified", "INTEGER NOT NULL DEFAULT 0"],
    ["users", "frozen", "INTEGER NOT NULL DEFAULT 0"], // 1 = cannot order or ask until the team checks
    ["users", "banned", "INTEGER NOT NULL DEFAULT 0"],
    ["users", "verified_only", "INTEGER NOT NULL DEFAULT 0"], // provider accepts verified visitors only
    ["places", "open_until", "INTEGER NOT NULL DEFAULT 0"], // owner pressed "Open now": open until this time (ms)
    ["users", "country", "TEXT NOT NULL DEFAULT ''"], // where they come from: Arabic reaches them in that dialect
    ["help_requests", "visitor_seen", "INTEGER NOT NULL DEFAULT 1"], // 0 = accepted, the visitor has not looked yet
  ];
  for (const [t, c, def] of add) if (!has(t, c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
  // Which browsers each account used, so one person can't review themselves from a second account.
  // The newest message each person has seen in each chat, for the unread count.
  // Phone notifications: each browser that said yes, and the server's own signing key (made once).
  db.exec(`CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS server_keys (name TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  // Who each help request was sent to, how many of their phones got the alert, and when they first saw it.
  db.exec(`CREATE TABLE IF NOT EXISTS help_recipients (help_id INTEGER NOT NULL REFERENCES help_requests(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, phones INTEGER NOT NULL DEFAULT 0, delivered INTEGER NOT NULL DEFAULT 0,
    seen_at TEXT, PRIMARY KEY (help_id, user_id))`);
  db.exec(`CREATE TABLE IF NOT EXISTS chat_reads (chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, last_id INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (chat_id, user_id))`);
  db.exec(`CREATE TABLE IF NOT EXISTS blocks (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (user_id, blocked_id));
    CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY, reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_id INTEGER REFERENCES users(id) ON DELETE CASCADE, place_id INTEGER REFERENCES places(id) ON DELETE CASCADE,
      chat_id INTEGER REFERENCES chats(id) ON DELETE SET NULL, kind TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS bans (kind TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (kind, value));`);
  db.exec("CREATE TABLE IF NOT EXISTS user_devices (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, device TEXT NOT NULL, PRIMARY KEY (user_id, device))");
  db.exec(EXP_SCHEMA);
  // 10 Dec 2026: the local model sometimes answered questions instead of translating them, and some
  // results had "؟?" at the end. Drop stored machine translations once, so they are made again.
  // v2 (same day): Arabic output is now always Modern Standard Arabic, so dialect results go too.
  if ((db.pragma("user_version", { simple: true }) as number) < 2) {
    db.prepare("DELETE FROM translations WHERE provider IN ('local', 'free')").run();
    db.pragma("user_version = 2");
  }
  // v3 (19 Dec 2026): the free translator dropped every sentence after the first one; it now gets one
  // sentence at a time. Drop its stored results once so they are made again.
  if ((db.pragma("user_version", { simple: true }) as number) < 3) {
    db.prepare("DELETE FROM translations WHERE provider = 'free'").run();
    db.pragma("user_version = 3");
  }
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_uaepass ON users(uaepass_uuid) WHERE uaepass_uuid != ''");
}

/** Owner decision 10 Dec 2026: no invented data on the live site. Removes every sample person and place and all that hangs on them. */
export function removeSamples(db: Database.Database) {
  const people = "(SELECT id FROM users WHERE is_sample = 1)";
  const places = "(SELECT id FROM places WHERE is_sample = 1)";
  db.transaction(() => {
    db.prepare(`DELETE FROM chats WHERE a_id IN ${people} OR b_id IN ${people} OR place_id IN ${places}`).run();
    db.prepare(`DELETE FROM messages WHERE sender_id IN ${people}`).run();
    db.prepare(`DELETE FROM orders WHERE place_id IN ${places} OR visitor_id IN ${people}`).run();
    db.prepare(`DELETE FROM reviews WHERE place_id IN ${places}`).run();
    db.prepare("DELETE FROM places WHERE is_sample = 1").run();
    db.prepare("DELETE FROM users WHERE is_sample = 1").run();
  })();
}

function open(): Database.Database {
  const file = process.env.DB_PATH ?? path.join(process.cwd(), "data", "rafeeq.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  migrate(db);
  // Default: real, checked places only. SEED=demo adds invented shops and people (tests and screenshots only).
  // SEED=off loads nothing.
  const seed = process.env.SEED ?? "real";
  if (seed === "demo") {
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM places").get() as { n: number };
    if (n === 0) seedDemo(db);
  } else removeSamples(db);
  if (seed !== "off") seedReal(db);
  if (seed === "demo") seedSampleExperiences(db);
  return db;
}

// One connection per server process (kept across hot reloads in dev).
const g = globalThis as unknown as { __rafeeqDb?: Database.Database };
export function db(): Database.Database {
  g.__rafeeqDb ??= open();
  return g.__rafeeqDb;
}
