import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';

/**
 * Migrações versionadas, aplicadas por ordem com `PRAGMA user_version`.
 * Nunca editar uma migração já publicada: acrescentar uma nova no fim da lista.
 */
interface Migration {
  version: number;
  up: (db: SQLiteDatabase) => Promise<void>;
}

export const SETTING_ACTIVE_MOTORCYCLE = 'activeMotorcycleId';

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE motorcycles (
          id TEXT PRIMARY KEY NOT NULL,
          make TEXT NOT NULL,
          model TEXT NOT NULL,
          year INTEGER NOT NULL,
          nickname TEXT NOT NULL DEFAULT '',
          createdAt INTEGER NOT NULL
        );

        CREATE TABLE trips (
          id TEXT PRIMARY KEY NOT NULL,
          motorcycleId TEXT NOT NULL REFERENCES motorcycles(id),
          startedAt INTEGER NOT NULL,
          endedAt INTEGER,
          status TEXT NOT NULL,
          distanceKm REAL NOT NULL DEFAULT 0,
          maxSpeedKmh REAL,
          avgSpeedKmh REAL,
          maxRpm REAL,
          maxEngineTempC REAL
        );

        CREATE TABLE samples (
          tripId TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          t INTEGER NOT NULL,
          rpm REAL,
          speedKmh REAL,
          throttlePct REAL,
          engineTempC REAL,
          lat REAL,
          lon REAL
        );
        CREATE INDEX idx_samples_trip_t ON samples(tripId, t);

        CREATE TABLE settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);

      // Mota inicial: a CFMOTO 450 SR, já ativa.
      const id = randomUUID();
      await db.runAsync(
        'INSERT INTO motorcycles (id, make, model, year, nickname, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        'CFMOTO',
        '450 SR',
        2024,
        '450 SR',
        Date.now()
      );
      await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', SETTING_ACTIVE_MOTORCYCLE, id);
    },
  },
];

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    // Cada migração e a subida do user_version são atómicas: ou ficam as duas, ou nenhuma.
    await db.withExclusiveTransactionAsync(async (txn) => {
      await migration.up(txn);
      await txn.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
