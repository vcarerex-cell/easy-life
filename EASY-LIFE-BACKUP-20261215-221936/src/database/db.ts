import * as SQLite from 'expo-sqlite';

export const dbPromise = SQLite.openDatabaseAsync('easylife.db');

let initializationPromise: ReturnType<typeof SQLite.openDatabaseAsync> | null = null;

export function initializeDatabase() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const db = await dbPromise;

      await db.execAsync(`
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS folders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS videos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          url TEXT NOT NULL,
          platform TEXT,
          folder_id INTEGER,
          category TEXT DEFAULT 'Other',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (folder_id) REFERENCES folders(id)
        );
      `);

      const columns = await db.getAllAsync<{ name: string }>(
        'PRAGMA table_info(videos)'
      );

      if (!columns.some((column) => column.name === 'category')) {
        await db.execAsync(
          "ALTER TABLE videos ADD COLUMN category TEXT DEFAULT 'Other'"
        );
      }

      return db;
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}
