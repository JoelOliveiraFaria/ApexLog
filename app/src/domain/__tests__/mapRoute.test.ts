import { buildMapView, tileUrl, worldX, worldY } from '../mapTiles';
import { extractRoute, simplifyRoute, type RoutePoint } from '../route';
import type { TelemetrySample } from '../../types/telemetry';

function sample(t: number, lat: number | null, lon: number | null): TelemetrySample {
  return { t, rpm: 1000, speedKmh: 30, throttlePct: 5, engineTempC: 80, lat, lon };
}

describe('extractRoute', () => {
  it('ignora amostras sem posição, valores inválidos e pontos repetidos seguidos', () => {
    const route = extractRoute([
      sample(0, 38.7, -9.1),
      sample(1, null, null),
      sample(2, 38.7, -9.1),
      sample(3, 95, 10),
      sample(4, Number.NaN, 0),
      sample(5, 38.71, -9.12),
    ]);
    expect(route).toEqual([
      { lat: 38.7, lon: -9.1 },
      { lat: 38.71, lon: -9.12 },
    ]);
  });

  it('sem GPS devolve um percurso vazio', () => {
    expect(extractRoute([sample(0, null, null)])).toEqual([]);
  });
});

describe('simplifyRoute', () => {
  const line: RoutePoint[] = Array.from({ length: 1000 }, (_, i) => ({ lat: 38 + i / 1000, lon: -9 }));

  it('mantém o primeiro e o último ponto e respeita o limite', () => {
    const simple = simplifyRoute(line, 100);
    expect(simple).toHaveLength(100);
    expect(simple[0]).toEqual(line[0]);
    expect(simple[99]).toEqual(line[999]);
  });

  it('não mexe num percurso que já cabe', () => {
    expect(simplifyRoute(line.slice(0, 5), 100)).toHaveLength(5);
  });
});

describe('projeção Web Mercator', () => {
  it('o equador e o meridiano zero ficam a meio do mundo', () => {
    expect(worldX(0, 1)).toBeCloseTo(256);
    expect(worldY(0, 1)).toBeCloseTo(256);
  });

  it('o URL do mosaico tem o formato do OpenStreetMap', () => {
    expect(tileUrl(12, 1000, 1500)).toBe('https://tile.openstreetmap.org/12/1000/1500.png');
  });
});

describe('buildMapView', () => {
  const route: RoutePoint[] = [
    { lat: 38.7, lon: -9.2 },
    { lat: 38.75, lon: -9.1 },
  ];

  it('devolve null sem pontos ou sem área', () => {
    expect(buildMapView([], 300, 250)).toBeNull();
    expect(buildMapView(route, 0, 250)).toBeNull();
  });

  it('escolhe um zoom em que o percurso cabe na vista com margem', () => {
    const view = buildMapView(route, 300, 260, 28)!;
    const a = view.project(route[0]);
    const b = view.project(route[1]);
    for (const p of [a, b]) {
      expect(p.x).toBeGreaterThanOrEqual(28 - 0.5);
      expect(p.x).toBeLessThanOrEqual(300 - 28 + 0.5);
      expect(p.y).toBeGreaterThanOrEqual(28 - 0.5);
      expect(p.y).toBeLessThanOrEqual(260 - 28 + 0.5);
    }
  });

  it('o centro do percurso projeta-se no centro da vista', () => {
    const view = buildMapView(route, 300, 260)!;
    const midLon = (route[0].lon + route[1].lon) / 2;
    const projectedX = view.project({ lat: 38.725, lon: midLon }).x;
    expect(projectedX).toBeCloseTo(150, 0);
  });

  it('um único ponto usa o zoom de rua e fica ao centro', () => {
    const view = buildMapView([route[0]], 300, 260)!;
    expect(view.zoom).toBe(16);
    const p = view.project(route[0]);
    expect(p.x).toBeCloseTo(150, 0);
    expect(p.y).toBeCloseTo(130, 0);
  });

  it('os mosaicos cobrem a vista inteira', () => {
    const view = buildMapView(route, 300, 260)!;
    const left = Math.min(...view.tiles.map((t) => t.left));
    const top = Math.min(...view.tiles.map((t) => t.top));
    const right = Math.max(...view.tiles.map((t) => t.left + t.size));
    const bottom = Math.max(...view.tiles.map((t) => t.top + t.size));
    expect(left).toBeLessThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(300);
    expect(bottom).toBeGreaterThanOrEqual(260);
    expect(view.tiles.length).toBeLessThanOrEqual(9);
  });
});
