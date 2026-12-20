/** Velocidade a partir da qual a mota conta como "a andar". */
export const START_SPEED_KMH = 5;
/** Quanto tempo seguido acima da velocidade de arranque antes de começar a viagem. */
export const START_HOLD_MS = 3000;
/** Ligação ao adaptador perdida durante este tempo termina a viagem (semáforos não chegam lá). */
export const END_BLE_LOST_MS = 3 * 60 * 1000;
/** ECU sem resposta (mota desligada) durante este tempo termina a viagem. */
export const IGNITION_OFF_STOP_MS = 10 * 1000;
/** Viagens automáticas abaixo disto são descartadas (arranques falsos). */
export const MIN_TRIP_MS = 60 * 1000;
export const MIN_TRIP_KM = 0.2;

export interface AutoRecordConfig {
  startSpeedKmh: number;
  startHoldMs: number;
  endBleLostMs: number;
  ignitionOffStopMs: number;
}

export const DEFAULT_AUTO_CONFIG: AutoRecordConfig = {
  startSpeedKmh: START_SPEED_KMH,
  startHoldMs: START_HOLD_MS,
  endBleLostMs: END_BLE_LOST_MS,
  ignitionOffStopMs: IGNITION_OFF_STOP_MS,
};

export type AutoDecision = 'none' | 'start' | 'stop';

export interface AutoTickInput {
  now: number;
  /** Última velocidade conhecida; null se desconhecida ou desatualizada. */
  speedKmh: number | null;
  connectionReady: boolean;
  ignitionOff: boolean;
  recording: boolean;
}

/**
 * Decide, a cada ciclo, se a gravação deve começar ou acabar sozinha. É pura (só recebe o
 * relógio e o estado) para se poder testar sem Bluetooth.
 *
 * - Começa: ligação pronta, ECU a responder e velocidade >= START_SPEED_KMH durante START_HOLD_MS.
 * - Acaba: ECU sem resposta há IGNITION_OFF_STOP_MS, ou ligação perdida há END_BLE_LOST_MS.
 * - Depois de uma viagem acabar, só volta a começar outra depois de a mota ter parado
 *   (velocidade < START_SPEED_KMH), para uma paragem manual em andamento não reiniciar logo.
 */
export class AutoRecordTracker {
  private movingSince: number | null = null;
  private notReadySince: number | null = null;
  private ignitionOffSince: number | null = null;
  private needsStandstill = false;

  constructor(private config: AutoRecordConfig = DEFAULT_AUTO_CONFIG) {}

  /** Os limiares podem mudar em andamento (Definições); aplicam-se a partir do próximo ciclo. */
  setConfig(config: AutoRecordConfig): void {
    this.config = config;
  }

  tick(input: AutoTickInput): AutoDecision {
    const { now, speedKmh, connectionReady, ignitionOff, recording } = input;
    const { startSpeedKmh, startHoldMs, endBleLostMs, ignitionOffStopMs } = this.config;

    this.notReadySince = connectionReady ? null : (this.notReadySince ?? now);
    this.ignitionOffSince = ignitionOff ? (this.ignitionOffSince ?? now) : null;

    if (recording) {
      this.movingSince = null;
      const bleLost = this.notReadySince !== null && now - this.notReadySince >= endBleLostMs;
      const ignitionDead = this.ignitionOffSince !== null && now - this.ignitionOffSince >= ignitionOffStopMs;
      if (bleLost || ignitionDead) {
        this.markStopped();
        return 'stop';
      }
      return 'none';
    }

    if (this.needsStandstill) {
      if (speedKmh !== null && speedKmh < startSpeedKmh) this.needsStandstill = false;
      this.movingSince = null;
      return 'none';
    }

    const moving = connectionReady && !ignitionOff && speedKmh !== null && speedKmh >= startSpeedKmh;
    if (!moving) {
      this.movingSince = null;
      return 'none';
    }

    this.movingSince = this.movingSince ?? now;
    if (now - this.movingSince >= startHoldMs) {
      this.movingSince = null;
      return 'start';
    }
    return 'none';
  }

  /** Chamar quando uma viagem acaba (por qualquer motivo, incluindo o botão manual). */
  markStopped(): void {
    this.needsStandstill = true;
    this.movingSince = null;
  }

  reset(): void {
    this.movingSince = null;
    this.notReadySince = null;
    this.ignitionOffSince = null;
    this.needsStandstill = false;
  }
}

/** Uma viagem automática demasiado curta (menos de 1 min ou 200 m) é um arranque falso. */
export function isTripTooShort(durationMs: number, distanceKm: number): boolean {
  return durationMs < MIN_TRIP_MS || distanceKm < MIN_TRIP_KM;
}
