import { randomUUID } from 'expo-crypto';
import { getDatabase } from '../db/database';
import { computeTripStats } from '../domain/tripStats';
import type { TelemetrySample } from '../types/telemetry';
import type { Trip } from '../types/trip';

const TRIP_SELECT = `
  SELECT t.id, t.motorcycleId, t.startedAt, t.endedAt, t.status, t.distanceKm,
         t.maxSpeedKmh, t.avgSpeedKmh, t.maxRpm, t.maxEngineTempC,
         (SELECT COUNT(*) FROM samples s WHERE s.tripId = t.id) AS sampleCount
  FROM trips t
`;

/** Cria uma viagem em estado `recording` e devolve o seu id. */
export async function startTrip(motorcycleId: string, startedAt: number): Promise<string> {
  const db = await getDatabase();
  const id = randomUUID();
  await db.runAsync(
    "INSERT INTO trips (id, motorcycleId, startedAt, status) VALUES (?, ?, ?, 'recording')",
    id,
    motorcycleId,
    startedAt
  );
  return id;
}

/** Linhas por INSERT: 500 x 8 parâmetros fica bem abaixo do limite de variáveis do SQLite. */
const INSERT_CHUNK_SIZE = 500;
const ROW_PLACEHOLDERS = '(?, ?, ?, ?, ?, ?, ?, ?)';

/**
 * Escreve um lote de amostras com INSERTs multi-linha na ligação principal. Cada INSERT é atómico
 * sem transação explícita, e usa a ligação com `foreign_keys=ON` (uma transação exclusiva abriria
 * uma ligação nova, sem os PRAGMA). O TripRecorder já serializa as chamadas.
 */
export async function appendSamples(tripId: string, samples: TelemetrySample[]): Promise<void> {
  if (samples.length === 0) return;
  const db = await getDatabase();

  for (let i = 0; i < samples.length; i += INSERT_CHUNK_SIZE) {
    const chunk = samples.slice(i, i + INSERT_CHUNK_SIZE);
    const params: (string | number | null)[] = [];
    for (const s of chunk) {
      params.push(tripId, s.t, s.rpm, s.speedKmh, s.throttlePct, s.engineTempC, s.lat ?? null, s.lon ?? null);
    }
    await db.runAsync(
      `INSERT INTO samples (tripId, t, rpm, speedKmh, throttlePct, engineTempC, lat, lon) VALUES ${chunk
        .map(() => ROW_PLACEHOLDERS)
        .join(', ')}`,
      params
    );
  }
}

export async function getSamples(tripId: string): Promise<TelemetrySample[]> {
  const db = await getDatabase();
  return db.getAllAsync<TelemetrySample>(
    'SELECT t, rpm, speedKmh, throttlePct, engineTempC, lat, lon FROM samples WHERE tripId = ? ORDER BY t ASC',
    tripId
  );
}

/** Fecha a viagem: calcula as estatísticas a partir das amostras guardadas e marca-a `finished`. */
export async function finishTrip(tripId: string, endedAt: number): Promise<void> {
  const db = await getDatabase();
  const stats = computeTripStats(await getSamples(tripId));
  await db.runAsync(
    `UPDATE trips
     SET endedAt = ?, status = 'finished', distanceKm = ?, maxSpeedKmh = ?, avgSpeedKmh = ?, maxRpm = ?, maxEngineTempC = ?
     WHERE id = ?`,
    endedAt,
    stats.distanceKm,
    stats.maxSpeedKmh,
    stats.avgSpeedKmh,
    stats.maxRpm,
    stats.maxEngineTempC,
    tripId
  );
}

export async function getTrip(tripId: string): Promise<Trip | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Trip>(`${TRIP_SELECT} WHERE t.id = ?`, tripId);
}

export async function listTrips(limit = 50): Promise<Trip[]> {
  const db = await getDatabase();
  return db.getAllAsync<Trip>(`${TRIP_SELECT} ORDER BY t.startedAt DESC LIMIT ?`, limit);
}

export async function deleteTrip(tripId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM trips WHERE id = ?', tripId);
}

/**
 * Fecha as viagens que ficaram em `recording` (app morta a meio): o fim é o instante da última
 * amostra, ou o início se não houver nenhuma. Chamar uma vez no arranque.
 */
export async function recoverOpenTrips(excludeTripId: string | null = null): Promise<number> {
  const db = await getDatabase();
  const open = await db.getAllAsync<{ id: string; startedAt: number; lastT: number | null }>(
    `SELECT t.id, t.startedAt, (SELECT MAX(s.t) FROM samples s WHERE s.tripId = t.id) AS lastT
     FROM trips t WHERE t.status = 'recording'`
  );
  let recovered = 0;
  for (const trip of open) {
    // A viagem que o motor de gravação ainda tem aberta (o ecrã foi reaberto com a app viva) não se fecha.
    if (trip.id === excludeTripId) continue;
    try {
      await finishTrip(trip.id, trip.lastT ?? trip.startedAt);
      recovered += 1;
    } catch (err) {
      console.log('Não foi possível recuperar a viagem aberta', trip.id, err);
    }
  }
  return recovered;
}
