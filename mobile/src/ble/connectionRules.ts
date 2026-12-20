/** Serviços BLE típicos de adaptadores ELM327 (iCar Pro: FFF0; módulos HM-10: FFE0). */
export const ELM_SERVICE_UUIDS = [
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

const ELM_NAME_PATTERN = /vgate|icar|obd|elm327|vlink|veepeak|viecar|kw902|carista|konnwei/i;

/** Esperas (ms) entre tentativas de ligação: 1 s, 2 s, 5 s, 10 s e depois sempre 10 s. */
const BACKOFF_STEPS_MS = [1000, 2000, 5000, 10000];

/** Espera antes da tentativa `attempt` (0 = primeira falha). */
export function nextBackoffMs(attempt: number): number {
  const index = Math.min(Math.max(attempt, 0), BACKOFF_STEPS_MS.length - 1);
  return BACKOFF_STEPS_MS[index];
}

/**
 * Decide se um dispositivo do scan parece um adaptador OBD: anuncia um serviço ELM327 conhecido
 * ou tem um nome típico. Dispositivos sem nome e sem serviço conhecido (auscultadores, relógios,
 * beacons...) ficam de fora da lista.
 */
export function isLikelyObdAdapter(device: { name?: string | null; serviceUUIDs?: string[] | null }): boolean {
  const services = (device.serviceUUIDs ?? []).map((u) => u.toLowerCase());
  if (services.some((u) => ELM_SERVICE_UUIDS.includes(u))) return true;
  return !!device.name && ELM_NAME_PATTERN.test(device.name);
}

/**
 * Deteta "mota desligada": a ECU deixa de responder (NO DATA / UNABLE TO CONNECT) a vários
 * ciclos seguidos. Um único ciclo bom volta a pôr o estado normal.
 */
export class IgnitionTracker {
  private misses = 0;

  constructor(private readonly threshold = 3) {}

  /** Regista um ciclo de leitura; devolve true se a ignição parece desligada. */
  record(hasData: boolean): boolean {
    this.misses = hasData ? 0 : this.misses + 1;
    return this.isOff;
  }

  get isOff(): boolean {
    return this.misses >= this.threshold;
  }

  reset(): void {
    this.misses = 0;
  }
}
