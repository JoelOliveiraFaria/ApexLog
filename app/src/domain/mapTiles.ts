import type { RoutePoint } from './route';

const TILE_SIZE = 256;
const MAX_ZOOM = 17;
const SINGLE_POINT_ZOOM = 16;

export interface MapTile {
  key: string;
  uri: string;
  /** Nome do mosaico na cache do telemóvel. */
  fileName: string;
  /** Posição do canto superior esquerdo do mosaico dentro da vista, em píxeis. */
  left: number;
  top: number;
  size: number;
}

export interface MapView {
  zoom: number;
  /** Converte uma posição em píxeis da vista (a mesma projeção dos mosaicos). */
  project: (point: RoutePoint) => { x: number; y: number };
  tiles: MapTile[];
}

/** Coordenada X em píxeis do mundo (Web Mercator) para um nível de zoom. */
export function worldX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * TILE_SIZE * 2 ** zoom;
}

/** Coordenada Y em píxeis do mundo (Web Mercator) para um nível de zoom. */
export function worldY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  const mercator = Math.log(Math.tan(rad) + 1 / Math.cos(rad));
  return ((1 - mercator / Math.PI) / 2) * TILE_SIZE * 2 ** zoom;
}

export function tileUrl(zoom: number, x: number, y: number): string {
  return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

/**
 * Calcula a vista do mapa para um percurso: o maior zoom em que o percurso cabe na área com a
 * margem pedida, a projeção posição para píxeis e os mosaicos que cobrem a vista. Os mosaicos e o
 * percurso usam a mesma projeção, por isso alinham-se.
 */
export function buildMapView(points: RoutePoint[], width: number, height: number, padding = 28): MapView | null {
  if (points.length === 0 || width <= 0 || height <= 0) return null;

  let minLat = points[0].lat;
  let maxLat = points[0].lat;
  let minLon = points[0].lon;
  let maxLon = points[0].lon;
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  const singlePoint = minLat === maxLat && minLon === maxLon;
  let zoom = 1;
  if (singlePoint) {
    zoom = SINGLE_POINT_ZOOM;
  } else {
    for (let z = MAX_ZOOM; z >= 1; z -= 1) {
      const dx = worldX(maxLon, z) - worldX(minLon, z);
      const dy = worldY(minLat, z) - worldY(maxLat, z);
      if (dx <= width - padding * 2 && dy <= height - padding * 2) {
        zoom = z;
        break;
      }
    }
  }

  const centerX = (worldX(minLon, zoom) + worldX(maxLon, zoom)) / 2;
  const centerY = (worldY(minLat, zoom) + worldY(maxLat, zoom)) / 2;
  const originX = centerX - width / 2;
  const originY = centerY - height / 2;

  const tilesPerSide = 2 ** zoom;
  const firstX = Math.floor(originX / TILE_SIZE);
  const lastX = Math.floor((originX + width) / TILE_SIZE);
  const firstY = Math.max(0, Math.floor(originY / TILE_SIZE));
  const lastY = Math.min(tilesPerSide - 1, Math.floor((originY + height) / TILE_SIZE));

  const tiles: MapTile[] = [];
  for (let ty = firstY; ty <= lastY; ty += 1) {
    for (let tx = firstX; tx <= lastX; tx += 1) {
      const wrappedX = ((tx % tilesPerSide) + tilesPerSide) % tilesPerSide;
      tiles.push({
        key: `${zoom}/${wrappedX}/${ty}@${tx}`,
        uri: tileUrl(zoom, wrappedX, ty),
        fileName: `${zoom}_${wrappedX}_${ty}.png`,
        left: tx * TILE_SIZE - originX,
        top: ty * TILE_SIZE - originY,
        size: TILE_SIZE,
      });
    }
  }

  return {
    zoom,
    project: (p) => ({ x: worldX(p.lon, zoom) - originX, y: worldY(p.lat, zoom) - originY }),
    tiles,
  };
}
