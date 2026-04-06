// services/localDb.ts - Persistencia local con expo-sqlite
import * as SQLite from "expo-sqlite";

export interface LocalNote {
  id: number;
  server_id: number | null;
  title: string;
  content: string;
  is_synced: number;
  created_at: string;
  updated_at: string;
}

let db: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync("notas_local.db");
  }
  return db;
}

export async function initLocalDb(): Promise<void> {
  const database = await getDb();
  await database.execAsync(`DROP TABLE IF EXISTS notes;`);
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS notes (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      server_id  INTEGER UNIQUE,
      title      TEXT NOT NULL,
      content    TEXT DEFAULT '',
      is_synced  INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

export async function getAllLocal(): Promise<LocalNote[]> {
  const database = await getDb();
  return await database.getAllAsync<LocalNote>(
    "SELECT * FROM notes ORDER BY updated_at DESC",
  );
}

export async function saveLocal(
  title: string,
  content: string,
  serverId?: number,
): Promise<number> {
  const database = await getDb();
  const result = await database.runAsync(
    "INSERT INTO notes (title, content, server_id, is_synced) VALUES (?, ?, ?, ?)",
    [title, content, serverId ?? null, serverId ? 1 : 0],
  );
  return result.lastInsertRowId;
}

export async function updateLocal(
  id: number,
  title: string,
  content: string,
): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    "UPDATE notes SET title=?, content=?, updated_at=datetime('now') WHERE id=?",
    [title, content, id],
  );
}

export async function deleteLocal(id: number): Promise<void> {
  const database = await getDb();
  await database.runAsync("DELETE FROM notes WHERE id=?", [id]);
}

export async function getUnsynced(): Promise<LocalNote[]> {
  const database = await getDb();
  return await database.getAllAsync<LocalNote>(
    "SELECT * FROM notes WHERE is_synced = 0",
  );
}

export async function markAllSynced(): Promise<void> {
  const database = await getDb();
  await database.runAsync("UPDATE notes SET is_synced = 1");
}

export async function replaceAllWithServer(
  serverNotes: { id: number; title: string; content: string | null }[],
): Promise<void> {
  const database = await getDb();
  await database.runAsync("DELETE FROM notes WHERE is_synced = 1");
  for (const note of serverNotes) {
    await database.runAsync(
      `INSERT OR IGNORE INTO notes (server_id, title, content, is_synced)
       VALUES (?, ?, ?, 1)`,
      [note.id, note.title, note.content ?? ""],
    );
  }
}
