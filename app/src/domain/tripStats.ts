import type { TelemetrySample } from '../types/telemetry';
import type { TripStats } from '../types/trip';

/** Intervalo máximo entre duas amostras para integrar distância; acima disto é um buraco (BLE caiu). */
export const MAX_GAP_MS = 5000;

// Loop em vez de Math.max(...values): o spread rebenta com listas muito grandes (viagens longas).
function maxOf(values: number[]): number | null {
  if (values.length === 0) return null;
  let max = values[0];
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] > max) max = values[i];
  }
  return max;
}

/**
 * Calcula as estatísticas de uma viagem a partir das amostras (ordenadas por `t`).
 * Valores `null` são ignorados; sem nenhum valor válido o resultado é `null`, nunca 0.
 * A distância é a integração trapezoidal da velocidade entre amostras consecutivas
 * que tenham ambas velocidade válida e não estejam separadas por mais de MAX_GAP_MS.
 */
export function computeTripStats(samples: TelemetrySample[]): TripStats {
  if (samples.length === 0) {
    return {
      durationMs: 0,
      distanceKm: 0,
      maxSpeedKmh: null,
      avgSpeedKmh: null,
      maxRpm: null,
      maxEngineTempC: null,
    };
  }

  const speeds: number[] = [];
  const rpms: number[] = [];
  const temps: number[] = [];
  let distanceKm = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    if (s.speedKmh !== null) speeds.push(s.speedKmh);
    if (s.rpm !== null) rpms.push(s.rpm);
    if (s.engineTempC !== null) temps.push(s.engineTempC);

    if (i === 0) continue;
    const prev = samples[i - 1];
    const dtMs = s.t - prev.t;
    if (prev.speedKmh === null || s.speedKmh === null) continue;
    if (dtMs <= 0 || dtMs > MAX_GAP_MS) continue;

    const avgSegmentKmh = (prev.speedKmh + s.speedKmh) / 2;
    distanceKm += avgSegmentKmh * (dtMs / 3_600_000);
  }

  const avgSpeedKmh =
    speeds.length > 0
      ? Math.round((speeds.reduce((sum, v) => sum + v, 0) / speeds.length) * 10) / 10
      : null;

  return {
    durationMs: samples[samples.length - 1].t - samples[0].t,
    distanceKm: Math.round(distanceKm * 100) / 100,
    maxSpeedKmh: maxOf(speeds),
    avgSpeedKmh,
    maxRpm: maxOf(rpms),
    maxEngineTempC: maxOf(temps),
  };
}
