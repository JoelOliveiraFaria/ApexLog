import * as SQLite from 'expo-sqlite';
import { initSchema } from './schema';

const DATABASE_NAME = 'apexlog.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Abre a base de dados (singleton) e cria o esquema (se faltar) na primeira chamada.
 * Chamadas concorrentes partilham a mesma promessa, por isso o esquema é criado uma só vez.
 */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      try {
        await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 2000;');
        await initSchema(db);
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
