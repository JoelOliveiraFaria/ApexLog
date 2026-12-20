import { computeTripStats, MAX_GAP_MS } from '../tripStats';
import type { TelemetrySample } from '../../types/telemetry';

function sample(t: number, over: Partial<TelemetrySample> = {}): TelemetrySample {
  return { t, rpm: 3000, speedKmh: 60, throttlePct: 20, engineTempC: 90, ...over };
}

describe('computeTripStats', () => {
  it('devolve zeros e null para uma lista vazia', () => {
    expect(computeTripStats([])).toEqual({
      durationMs: 0,
      distanceKm: 0,
      maxSpeedKmh: null,
      avgSpeedKmh: null,
      maxRpm: null,
      maxEngineTempC: null,
    });
  });

  it('60 km/h durante 60 s dá 1 km', () => {
    const samples: TelemetrySample[] = [];
    for (let s = 0; s <= 60; s += 1) samples.push(sample(s * 1000));
    const stats = computeTripStats(samples);
    expect(stats.distanceKm).toBe(1);
    expect(stats.durationMs).toBe(60_000);
    expect(stats.maxSpeedKmh).toBe(60);
    expect(stats.avgSpeedKmh).toBe(60);
  });

  it('devolve null (e não 0) quando todos os valores são null', () => {
    const nulls = { rpm: null, speedKmh: null, throttlePct: null, engineTempC: null };
    const stats = computeTripStats([sample(0, nulls), sample(1000, nulls)]);
    expect(stats.maxSpeedKmh).toBeNull();
    expect(stats.avgSpeedKmh).toBeNull();
    expect(stats.maxRpm).toBeNull();
    expect(stats.maxEngineTempC).toBeNull();
    expect(stats.distanceKm).toBe(0);
  });

  it('ignora nulls nos máximos e na média', () => {
    const stats = computeTripStats([
      sample(0, { speedKmh: 40, rpm: 2000, engineTempC: 80 }),
      sample(1000, { speedKmh: null, rpm: null, engineTempC: null }),
      sample(2000, { speedKmh: 80, rpm: 6000, engineTempC: 95 }),
    ]);
    expect(stats.maxSpeedKmh).toBe(80);
    expect(stats.avgSpeedKmh).toBe(60);
    expect(stats.maxRpm).toBe(6000);
    expect(stats.maxEngineTempC).toBe(95);
  });

  it('não integra distância através de uma velocidade null', () => {
    const stats = computeTripStats([
      sample(0),
      sample(1000, { speedKmh: null }),
      sample(2000),
    ]);
    expect(stats.distanceKm).toBe(0);
  });

  it('não integra distância através de um buraco maior que MAX_GAP_MS', () => {
    const stats = computeTripStats([sample(0), sample(MAX_GAP_MS + 1)]);
    expect(stats.distanceKm).toBe(0);
    expect(stats.durationMs).toBe(MAX_GAP_MS + 1);
  });

  it('ignora amostras fora de ordem ou com o mesmo instante', () => {
    const stats = computeTripStats([sample(1000), sample(1000), sample(500)]);
    expect(stats.distanceKm).toBe(0);
  });
});
