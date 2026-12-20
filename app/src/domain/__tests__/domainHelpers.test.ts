import { downsample } from '../downsample';
import { formatClock, formatDay, formatDuration, formatTimeOfDay } from '../format';
import { csvFileName, samplesToCsv } from '../exportCsv';
import { convertDistance, convertSpeed, convertTemperature, formatSpeed, formatTemperature } from '../units';
import { DEFAULT_SETTINGS, parseSettings, serializeSetting } from '../appSettings';
import type { TelemetrySample } from '../../types/telemetry';

function sample(t: number, speedKmh: number | null, over: Partial<TelemetrySample> = {}): TelemetrySample {
  return { t, rpm: 3000, speedKmh, throttlePct: 10, engineTempC: 90, ...over };
}

describe('downsample', () => {
  it('devolve uma lista vazia sem amostras', () => {
    expect(downsample([], (s) => s.speedKmh, 100)).toEqual([]);
  });

  it('mantém todas as amostras quando cabem no limite', () => {
    const points = downsample([sample(0, 10), sample(1000, 20)], (s) => s.speedKmh, 100);
    expect(points).toEqual([
      { x: 0, y: 10 },
      { x: 1000, y: 20 },
    ]);
  });

  it('reduz a no máximo maxPoints usando a média de cada grupo', () => {
    const samples = Array.from({ length: 1000 }, (_, i) => sample(i * 100, i % 2 === 0 ? 40 : 60));
    const points = downsample(samples, (s) => s.speedKmh, 100);
    expect(points.length).toBeLessThanOrEqual(100);
    expect(points[0].y).toBe(50);
  });

  it('ignora nulls na média e deixa o ponto a null se o grupo não tiver nenhum valor', () => {
    const samples = [sample(0, 10), sample(100, null), sample(200, null), sample(300, null)];
    const points = downsample(samples, (s) => s.speedKmh, 2);
    expect(points).toEqual([
      { x: 0, y: 10 },
      { x: 200, y: null },
    ]);
  });
});

describe('format', () => {
  it('formatDuration', () => {
    expect(formatDuration(45_000)).toBe('45 s');
    expect(formatDuration(12 * 60_000)).toBe('12 min');
    expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
    expect(formatDuration(-5)).toBe('0 s');
  });

  it('formatDay e formatTimeOfDay têm o formato dia/mês e hh:mm', () => {
    const t = new Date(2026, 11, 20, 14, 5).getTime();
    expect(formatDay(t)).toBe('20/12');
    expect(formatTimeOfDay(t)).toBe('14:05');
  });

  it('formatClock', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(75_000)).toBe('01:15');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });
});

describe('units', () => {
  it('converte para imperial e mantém o métrico', () => {
    expect(convertSpeed(100, 'metric')).toBe(100);
    expect(convertSpeed(160.9344, 'imperial')).toBeCloseTo(100, 5);
    expect(convertDistance(1.609344, 'imperial')).toBeCloseTo(1, 5);
    expect(convertTemperature(100, 'imperial')).toBe(212);
  });

  it('formata null como "--" (nunca 0)', () => {
    expect(formatSpeed(null, 'metric')).toBe('--');
    expect(formatTemperature(null, 'imperial')).toBe('--');
    expect(formatSpeed(0, 'metric')).toBe('0');
  });
});

describe('exportCsv', () => {
  it('escreve cabeçalho e uma linha por amostra, com nulls em branco', () => {
    const csv = samplesToCsv([sample(1000, 50), sample(2000, null, { rpm: null })]);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('timestamp_ms,iso_time,rpm,speed_kmh,throttle_pct,engine_temp_c,lat,lon');
    expect(lines[1]).toBe(`1000,${new Date(1000).toISOString()},3000,50,10,90,,`);
    expect(lines[2]).toBe(`2000,${new Date(2000).toISOString()},,,10,90,,`);
  });

  it('o nome do ficheiro não tem caracteres problemáticos', () => {
    expect(csvFileName({ startedAt: new Date(2026, 11, 20, 14, 5).getTime() })).toBe('apexlog-2026-12-20-1405.csv');
  });
});

describe('appSettings', () => {
  it('valores em falta caem no padrão', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('lê valores válidos e limita os que saem do intervalo', () => {
    expect(
      parseSettings({ autoRecordEnabled: '0', startSpeedKmh: '12', endBleLostMinutes: '99', units: 'imperial' })
    ).toEqual({
      autoRecordEnabled: false,
      startSpeedKmh: 12,
      endBleLostMinutes: 15,
      units: 'imperial',
      gpsEnabled: true,
      showMapTiles: true,
    });
  });

  it('lê os interruptores do GPS e do mapa com ruas', () => {
    expect(parseSettings({ gpsEnabled: '0', showMapTiles: '0' })).toMatchObject({
      gpsEnabled: false,
      showMapTiles: false,
    });
    expect(serializeSetting('gpsEnabled', false)).toBe('0');
    expect(serializeSetting('showMapTiles', true)).toBe('1');
  });

  it('lixo em texto cai no padrão', () => {
    expect(parseSettings({ startSpeedKmh: 'abc', units: 'xyz' })).toEqual(DEFAULT_SETTINGS);
  });

  it('serializa booleanos como 1/0 e números como texto', () => {
    expect(serializeSetting('autoRecordEnabled', true)).toBe('1');
    expect(serializeSetting('autoRecordEnabled', false)).toBe('0');
    expect(serializeSetting('startSpeedKmh', 8)).toBe('8');
  });
});
