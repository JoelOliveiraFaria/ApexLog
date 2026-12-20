import type { UnitSystem } from './units';

export interface AppSettings {
  /** Começar e acabar viagens sozinha (o botão manual funciona sempre). */
  autoRecordEnabled: boolean;
  /** Velocidade a partir da qual a viagem começa (km/h). */
  startSpeedKmh: number;
  /** Minutos de ligação perdida até a viagem acabar. */
  endBleLostMinutes: number;
  units: UnitSystem;
  /** Gravar a posição GPS em cada viagem, para o mapa do percurso. */
  gpsEnabled: boolean;
  /** Mostrar as ruas (mosaicos do OpenStreetMap, precisa de internet) por baixo do percurso. */
  showMapTiles: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  autoRecordEnabled: true,
  startSpeedKmh: 5,
  endBleLostMinutes: 3,
  units: 'metric',
  gpsEnabled: true,
  showMapTiles: true,
};

export const START_SPEED_RANGE = { min: 3, max: 30 } as const;
export const END_BLE_LOST_RANGE = { min: 1, max: 15 } as const;

/** Chaves usadas na tabela `settings`. */
export const SETTING_KEYS = {
  autoRecordEnabled: 'autoRecordEnabled',
  startSpeedKmh: 'startSpeedKmh',
  endBleLostMinutes: 'endBleLostMinutes',
  units: 'units',
  gpsEnabled: 'gpsEnabled',
  showMapTiles: 'showMapTiles',
} as const;

function clampInt(raw: string | null | undefined, fallback: number, range: { min: number; max: number }): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(range.max, Math.max(range.min, parsed));
}

function parseBool(raw: string | null | undefined, fallback: boolean): boolean {
  if (raw === null || raw === undefined) return fallback;
  return raw === '1';
}

/** Converte os valores em texto da tabela `settings` em definições válidas (valores em falta ou lixo caem no padrão). */
export function parseSettings(raw: Partial<Record<keyof AppSettings, string | null>>): AppSettings {
  return {
    autoRecordEnabled: parseBool(raw.autoRecordEnabled, DEFAULT_SETTINGS.autoRecordEnabled),
    startSpeedKmh: clampInt(raw.startSpeedKmh, DEFAULT_SETTINGS.startSpeedKmh, START_SPEED_RANGE),
    endBleLostMinutes: clampInt(raw.endBleLostMinutes, DEFAULT_SETTINGS.endBleLostMinutes, END_BLE_LOST_RANGE),
    units: raw.units === 'imperial' ? 'imperial' : 'metric',
    gpsEnabled: parseBool(raw.gpsEnabled, DEFAULT_SETTINGS.gpsEnabled),
    showMapTiles: parseBool(raw.showMapTiles, DEFAULT_SETTINGS.showMapTiles),
  };
}

const BOOLEAN_KEYS: ReadonlyArray<keyof AppSettings> = ['autoRecordEnabled', 'gpsEnabled', 'showMapTiles'];

/** Texto a guardar na tabela `settings` para cada definição. */
export function serializeSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): string {
  if (BOOLEAN_KEYS.includes(key)) return value ? '1' : '0';
  return String(value);
}
