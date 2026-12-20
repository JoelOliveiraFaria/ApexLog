export type TripStatus = 'recording' | 'finished';

/** Estatísticas calculadas ao fechar uma viagem. `null` quando não há leituras válidas. */
export interface TripStats {
  durationMs: number;
  distanceKm: number;
  maxSpeedKmh: number | null;
  avgSpeedKmh: number | null;
  maxRpm: number | null;
  maxEngineTempC: number | null;
}

export interface Trip {
  id: string;
  motorcycleId: string;
  startedAt: number;
  endedAt: number | null;
  status: TripStatus;
  distanceKm: number;
  maxSpeedKmh: number | null;
  avgSpeedKmh: number | null;
  maxRpm: number | null;
  maxEngineTempC: number | null;
  sampleCount: number;
}
