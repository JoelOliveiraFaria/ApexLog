import { randomUUID } from 'expo-crypto';
import { getDatabase } from '../db/database';
import { SETTING_ACTIVE_MOTORCYCLE } from '../db/migrations';
import type { Motorcycle } from '../types/motorcycle';
import { getSetting, setSetting } from './settingsRepository';

export interface CreateMotorcycleInput {
  make: string;
  model: string;
  year: number;
  nickname: string;
}

export async function listMotorcycles(): Promise<Motorcycle[]> {
  const db = await getDatabase();
  return db.getAllAsync<Motorcycle>(
    'SELECT id, make, model, year, nickname FROM motorcycles ORDER BY createdAt ASC'
  );
}

export async function createMotorcycle(input: CreateMotorcycleInput): Promise<Motorcycle> {
  const db = await getDatabase();
  const id = randomUUID();
  await db.runAsync(
    'INSERT INTO motorcycles (id, make, model, year, nickname, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    input.make,
    input.model,
    input.year,
    input.nickname,
    Date.now()
  );
  return { id, ...input };
}

/** A mota guardada como ativa em `settings`, ou null se ainda não foi escolhida (ou foi apagada). */
export async function getActiveMotorcycle(): Promise<Motorcycle | null> {
  const activeId = await getSetting(SETTING_ACTIVE_MOTORCYCLE);
  if (!activeId) return null;
  const db = await getDatabase();
  return db.getFirstAsync<Motorcycle>(
    'SELECT id, make, model, year, nickname FROM motorcycles WHERE id = ?',
    activeId
  );
}

export async function setActiveMotorcycle(motorcycleId: string): Promise<void> {
  await setSetting(SETTING_ACTIVE_MOTORCYCLE, motorcycleId);
}
