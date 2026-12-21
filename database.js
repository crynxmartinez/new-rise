import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

export const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function problem(status) {
  throw Object.assign(new Error("Save request rejected"), { status });
}

export function openDatabase(folder) {
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(join(folder, "farms.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA synchronous=FULL;
    PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS farms (
      id TEXT PRIMARY KEY, rev INTEGER, token TEXT, backup INTEGER, backupTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS parts (
      farm TEXT, name TEXT, changed INTEGER, value TEXT, previous TEXT, pinned TEXT,
      PRIMARY KEY (farm,name)
    ) WITHOUT ROWID;`);
  const head = db.prepare("SELECT * FROM farms WHERE id=?");
  const writeHead = db.prepare(
    "INSERT OR REPLACE INTO farms VALUES(?,?,?,?,?)",
  );
  // The first change after a backup pins the old value. Unchanged rows
  // serve all three versions without copying them on each save.
  const upsert =
    db.prepare(`INSERT INTO parts(farm,name,changed,value) VALUES(?,?,?,?)
    ON CONFLICT(farm,name) DO UPDATE SET
      pinned=CASE WHEN changed<=? THEN value ELSE pinned END,
      previous=value, changed=excluded.changed, value=excluded.value`);
  const read = db.prepare(`SELECT name, CASE
      WHEN ?='previous' AND changed=? THEN previous
      WHEN ?='backup' AND changed>? THEN pinned
      ELSE value END as data FROM parts WHERE farm=?`);
  function load(id, slot = "current") {
    const info = head.get(id);
    if (!info) return null;
    if (slot === "previous" && info.rev === 1) return null;
    const rows = read.all(slot, info.rev, slot, info.backup, id);
    const parts = Object.fromEntries(
      rows.filter((r) => r.data !== null).map((r) => [r.name, r.data]),
    );
    return { ...info, parts };
  }
  function save(id, packet, now = Date.now()) {
    const { base, token, changes } = packet ?? {};
    if (
      !uuid.test(token) ||
      typeof token !== "string" ||
      !Array.isArray(changes) ||
      !changes.length ||
      changes.length > 15000
    )
      problem(400);
    const info = head.get(id);
    if (info?.token === token) return { token, rev: info.rev };
    if ((info?.token ?? null) !== base) problem(409);
    const rev = (info?.rev || 0) + 1;
    const roll = !info || now - info.backupTime >= 300000;
    const backup = roll ? Math.max(1, rev - 1) : info.backup;
    db.exec("BEGIN IMMEDIATE");
    try {
      const names = new Set();
      for (const pair of changes) {
        if (!Array.isArray(pair) || pair.length !== 2) problem(400);
        const [name, value] = pair;
        if (
          typeof name !== "string" ||
          !/^(clock|farm|valley|herd|plot:\d{1,4}|hand:\d|queue:\d:\d{1,3})$/.test(
            name,
          ) ||
          names.has(name)
        )
          problem(400);
        if (value !== null) {
          if (typeof value !== "string") problem(400);
          try {
            JSON.parse(value);
          } catch {
            problem(400);
          }
        }
        names.add(name);
        upsert.run(id, name, rev, value, backup);
      }
      if (!info && !["clock", "farm", "valley"].every((k) => names.has(k)))
        problem(400);
      writeHead.run(id, rev, token, backup, roll ? now : info.backupTime);
      db.exec("COMMIT");
      return { token, rev };
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return { load, save, close: () => db.close() };
}
