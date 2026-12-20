import type { TelemetrySample } from '../types/telemetry';

export interface RoutePoint {
  lat: number;
  lon: number;
}

function isValid(lat: number | null | undefined, lon: number | null | undefined): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

/**
 * O percurso de uma viagem: as posições GPS das amostras, por ordem. Amostras sem posição
 * (GPS desligado, sem sinal) são ignoradas, tal como pontos repetidos seguidos (mota parada).
 */
export function extractRoute(samples: TelemetrySample[]): RoutePoint[] {
  const route: RoutePoint[] = [];
  for (const s of samples) {
    if (!isValid(s.lat, s.lon)) continue;
    const lat = s.lat as number;
    const lon = s.lon as number;
    const last = route[route.length - 1];
    if (last && last.lat === lat && last.lon === lon) continue;
    route.push({ lat, lon });
  }
  return route;
}

/** Reduz o percurso a no máximo `maxPoints` pontos, mantendo sempre o primeiro e o último. */
export function simplifyRoute(points: RoutePoint[], maxPoints: number): RoutePoint[] {
  if (maxPoints < 2 || points.length <= maxPoints) return points;

  const result: RoutePoint[] = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i += 1) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}
