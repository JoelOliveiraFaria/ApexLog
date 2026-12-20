import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';

export const SETTING_ACTIVE_MOTORCYCLE = 'activeMotorcycleId';

/**
 * Esquema completo da base de dados, criado do zero. É idempotente (IF NOT EXISTS), por isso
 * pode correr em todos os arranques. Não há migrações: se o esquema mudar, edita-se aqui e
 * desinstala-se a app (ou apaga-se a BD) para a recriar.
 */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS motorcycles (
    id TEXT PRIMARY KEY NOT NULL,
    make TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL,
    nickname TEXT NOT NULL DEFAULT '',
    createdAt INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS trips (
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

  CREATE TABLE IF NOT EXISTS samples (
    tripId TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    t INTEGER NOT NULL,
    rpm REAL,
    speedKmh REAL,
    throttlePct REAL,
    engineTempC REAL,
    lat REAL,
    lon REAL
  );
  CREATE INDEX IF NOT EXISTS idx_samples_trip_t ON samples(tripId, t);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`;

/** Cria as tabelas (se faltarem) e, na primeira vez, a CFMOTO 450 SR como mota ativa. */
export async function initSchema(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(SCHEMA);

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM motorcycles');
    if ((row?.count ?? 0) > 0) return;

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
    await db.runAsync(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      SETTING_ACTIVE_MOTORCYCLE,
      id
    );
  });
}
