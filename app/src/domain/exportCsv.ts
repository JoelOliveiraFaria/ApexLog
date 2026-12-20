import type { TelemetrySample } from '../types/telemetry';
import type { Trip } from '../types/trip';

const CSV_HEADER = 'timestamp_ms,iso_time,rpm,speed_kmh,throttle_pct,engine_temp_c,lat,lon';

function cell(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

/**
 * Converte as amostras de uma viagem em CSV (uma linha por amostra). Valores métricos, sempre
 * (a exportação não depende das unidades de apresentação) e leituras falhadas ficam em branco.
 */
export function samplesToCsv(samples: TelemetrySample[]): string {
  const rows = samples.map((s) =>
    [
      s.t,
      new Date(s.t).toISOString(),
      cell(s.rpm),
      cell(s.speedKmh),
      cell(s.throttlePct),
      cell(s.engineTempC),
      cell(s.lat),
      cell(s.lon),
    ].join(',')
  );
  return [CSV_HEADER, ...rows].join('\n') + '\n';
}

/** Nome do ficheiro exportado: apexlog-2026-12-20-1405.csv (hora local, sem caracteres problemáticos). */
export function csvFileName(trip: Pick<Trip, 'startedAt'>): string {
  const d = new Date(trip.startedAt);
  const two = (n: number) => String(n).padStart(2, '0');
  return `apexlog-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.csv`;
}
