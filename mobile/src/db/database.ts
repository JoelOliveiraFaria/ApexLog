import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';

const DATABASE_NAME = 'apexlog.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Abre a base de dados (singleton) e aplica as migrações pendentes na primeira chamada.
 * Chamadas concorrentes partilham a mesma promessa, por isso a migração corre uma só vez.
 */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      try {
        await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 2000;');
        await runMigrations(db);
      } catch (err) {
        await db.closeAsync().catch(() => {});
        throw err;
      }
      return db;
    })().catch((err) => {
      // Permite tentar de novo se a abertura falhar (em vez de ficar com a promessa rejeitada).
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}
