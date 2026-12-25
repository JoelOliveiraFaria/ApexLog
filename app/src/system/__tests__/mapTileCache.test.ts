import { fetch } from 'expo/fetch';
import { loadMapTile } from '../mapTileCache';

const mockFiles = new Map<string, { size: number; modificationTime: number }>();

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));
jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: class {
    create() {}
  },
  File: class {
    uri: string;
    name: string;
    constructor(_directory: unknown, name: string) {
      this.name = name;
      this.uri = `file:///${name}`;
    }
    get exists() {
      return mockFiles.has(this.name);
    }
    get size() {
      return mockFiles.get(this.name)?.size ?? 0;
    }
    get modificationTime() {
      return mockFiles.get(this.name)?.modificationTime ?? null;
    }
    write(bytes: Uint8Array) {
      mockFiles.set(this.name, { size: bytes.length, modificationTime: Date.now() });
    }
  },
}));

const mockFetch = fetch as unknown as jest.Mock;
const tile = { uri: 'https://tile.openstreetmap.org/12/1/2.png', fileName: '12_1_2.png' };
const DAY_MS = 24 * 60 * 60 * 1000;

const reply = (headers: Record<string, string> = {}, status = 200) => ({
  ok: status < 400,
  status,
  headers: new Headers(headers),
  arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
});

beforeEach(() => {
  mockFiles.clear();
  mockFetch.mockReset();
});

describe('loadMapTile', () => {
  it('identifica a app e só descarrega o mosaico uma vez', async () => {
    mockFetch.mockResolvedValue(reply());
    expect(await loadMapTile(tile)).toBe('file:///12_1_2.png');
    expect(await loadMapTile(tile)).toBe('file:///12_1_2.png');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(tile.uri, { headers: { 'User-Agent': 'ApexLog/1.2.3' } });
  });

  it('não guarda nem mostra o aviso de bloqueio, que chega com estado 200', async () => {
    mockFetch.mockResolvedValue(reply({ 'x-blocked': 'Access denied' }));
    expect(await loadMapTile(tile)).toBeNull();
    expect(mockFiles.size).toBe(0);
  });

  it('sem internet e sem cópia devolve null', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    expect(await loadMapTile(tile)).toBeNull();
  });

  it('sem internet usa a cópia antiga', async () => {
    mockFiles.set(tile.fileName, { size: 3, modificationTime: Date.now() - 60 * DAY_MS });
    mockFetch.mockRejectedValue(new Error('offline'));
    expect(await loadMapTile(tile)).toBe('file:///12_1_2.png');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
