import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import type { MapTile } from '../domain/mapTiles';

/** A política do OpenStreetMap pede no mínimo 7 dias de cache; as ruas mudam pouco. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** O OpenStreetMap recusa apps que não se identificam (o Android envia só "okhttp"). */
const USER_AGENT = `ApexLog/${Constants.expoConfig?.version ?? '1.0.0'}`;

const inFlight = new Map<string, Promise<string | null>>();

/**
 * Devolve o URI local de um mosaico: da cache do telemóvel se for recente, senão descarrega-o.
 * Sem internet usa a cópia antiga, se houver; sem cópia devolve null e o mapa fica só com a linha.
 */
export function loadMapTile(tile: Pick<MapTile, 'uri' | 'fileName'>): Promise<string | null> {
  const pending = inFlight.get(tile.fileName);
  if (pending) return pending;

  const request = readOrDownload(tile)
    .catch(() => null)
    .finally(() => inFlight.delete(tile.fileName));
  inFlight.set(tile.fileName, request);
  return request;
}

async function readOrDownload(tile: Pick<MapTile, 'uri' | 'fileName'>): Promise<string | null> {
  const directory = new Directory(Paths.cache, 'map-tiles');
  const file = new File(directory, tile.fileName);
  const cached = file.exists && file.size > 0;
  if (cached && Date.now() - (file.modificationTime ?? 0) < MAX_AGE_MS) return file.uri;

  try {
    const bytes = await download(tile.uri);
    directory.create({ intermediates: true, idempotent: true });
    file.write(bytes);
    return file.uri;
  } catch {
    return cached ? file.uri : null;
  }
}

async function download(url: string): Promise<Uint8Array> {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  // O aviso "Access blocked" chega como uma imagem com estado 200: só o cabeçalho o distingue.
  if (!response.ok || response.headers.get('x-blocked')) {
    throw new Error(`Mosaico recusado pelo servidor (${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}
