import { BleManager, State, Subscription } from 'react-native-ble-plx';
import { deleteSetting, getSetting, setSetting } from '../data/settingsRepository';
import { Elm327Client } from './Elm327Client';
import { isLikelyObdAdapter, nextBackoffMs } from './connectionRules';
import { requestBlePermissions } from './permissions';

export const SETTING_ADAPTER_ID = 'obdAdapterId';
export const SETTING_ADAPTER_NAME = 'obdAdapterName';

const CONNECT_TIMEOUT_MS = 10000;

export type ConnectionStatus =
  | 'idle'
  | 'permissionsDenied'
  | 'bluetoothOff'
  | 'scanning'
  | 'connecting'
  | 'initializing'
  | 'ready'
  | 'lost';

export interface AdapterInfo {
  id: string;
  name: string;
}

export interface ConnectionSnapshot {
  status: ConnectionStatus;
  /** Adaptadores encontrados no scan (só preenchido enquanto não há adaptador guardado). */
  adapters: AdapterInfo[];
  hasSavedAdapter: boolean;
  adapterName: string | null;
  /** Cliente ELM327 pronto a usar; só existe com status `ready`. */
  client: Elm327Client | null;
  /** Número de tentativas falhadas seguidas (0 quando ligado). */
  attempt: number;
  error: string | null;
}

type Listener = (snapshot: ConnectionSnapshot) => void;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Gere o ciclo de vida da ligação ao adaptador ELM327, sem intervenção do utilizador:
 *
 *   idle -> permissionsDenied | bluetoothOff | scanning | connecting
 *   connecting -> initializing -> ready
 *   ready -> lost -> connecting ... (reconexão com espera crescente)
 *
 * - Sem adaptador guardado: faz scan e deixa o utilizador escolher um (uma só vez). O id fica
 *   guardado na tabela `settings`.
 * - Com adaptador guardado: liga-se diretamente a esse id, sem lista nem toques.
 * - Acompanha o estado do Bluetooth: desligado -> `bluetoothOff`; ao voltar a ligar, continua sozinho.
 *
 * Cada ciclo tem uma "geração": qualquer passo assíncrono que acabe depois de o ciclo ter sido
 * substituído ou parado (generation diferente) desiste sem mexer no estado.
 */
export class ConnectionManager {
  private snapshot: ConnectionSnapshot = {
    status: 'idle',
    adapters: [],
    hasSavedAdapter: false,
    adapterName: null,
    client: null,
    attempt: 0,
    error: null,
  };

  private readonly listeners = new Set<Listener>();
  private generation = 0;
  private started = false;
  private bluetoothOn = false;
  private connectedId: string | null = null;
  private stateSubscription: Subscription | null = null;
  private disconnectSubscription: Subscription | null = null;

  constructor(private readonly manager: BleManager) {}

  getSnapshot(): ConnectionSnapshot {
    return this.snapshot;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private update(patch: Partial<ConnectionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener(this.snapshot));
  }

  /** Pede as permissões e começa a acompanhar o Bluetooth. Pode voltar a ser chamado depois de `permissionsDenied`. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    const granted = await requestBlePermissions();
    if (!this.started) return; // stop() chamado entretanto
    if (!granted) {
      this.started = false;
      this.update({ status: 'permissionsDenied' });
      return;
    }

    this.stateSubscription = this.manager.onStateChange((state) => this.onBluetoothState(state), true);
  }

  stop(): void {
    this.started = false;
    this.generation += 1;
    this.stateSubscription?.remove();
    this.stateSubscription = null;
    this.teardown();
  }

  private onBluetoothState(state: State): void {
    if (state === State.PoweredOn) {
      this.bluetoothOn = true;
      void this.runCycle();
    } else if (state === State.PoweredOff) {
      this.bluetoothOn = false;
      this.generation += 1;
      this.teardown();
      this.update({ status: 'bluetoothOff', client: null, adapters: [], attempt: 0, error: null });
    } else if (state === State.Unauthorized) {
      this.bluetoothOn = false;
      this.generation += 1;
      this.teardown();
      this.update({ status: 'permissionsDenied', client: null, adapters: [] });
      this.started = false;
    }
    // Unknown / Resetting / Unsupported: ignora e espera pelo próximo estado.
  }

  /** (Re)inicia o ciclo: liga ao adaptador guardado ou, se não houver, faz scan. */
  private async runCycle(): Promise<void> {
    if (!this.bluetoothOn) return;
    const gen = ++this.generation;
    this.teardown();
    this.update({ client: null, adapters: [], attempt: 0, error: null });

    let savedId: string | null;
    let savedName: string | null;
    try {
      savedId = await getSetting(SETTING_ADAPTER_ID);
      savedName = await getSetting(SETTING_ADAPTER_NAME);
    } catch (err) {
      if (gen === this.generation) {
        this.update({ status: 'lost', error: err instanceof Error ? err.message : 'Falha ao ler as definições.' });
      }
      return;
    }
    if (gen !== this.generation) return;

    this.update({ hasSavedAdapter: !!savedId, adapterName: savedName });
    if (savedId) {
      await this.connectWithRetry(savedId, savedName, gen);
    } else {
      this.scanForAdapters(gen);
    }
  }

  private scanForAdapters(gen: number): void {
    this.update({ status: 'scanning', adapters: [] });
    this.manager.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
      if (gen !== this.generation) return;
      if (error) {
        this.manager.stopDeviceScan();
        this.update({ error: error.message });
        return;
      }
      if (!device || !isLikelyObdAdapter(device)) return;
      if (this.snapshot.adapters.some((a) => a.id === device.id)) return;

      this.update({
        adapters: [
          ...this.snapshot.adapters,
          { id: device.id, name: device.name ?? device.localName ?? 'Adaptador OBD' },
        ],
      });
    });
  }

  /** Escolha do utilizador na lista do scan (só acontece na primeira ligação). */
  async selectAdapter(id: string): Promise<void> {
    const adapter = this.snapshot.adapters.find((a) => a.id === id);
    const gen = ++this.generation;
    this.manager.stopDeviceScan();
    await this.connectWithRetry(id, adapter?.name ?? null, gen);
  }

  /** Esquece o adaptador guardado e volta ao scan para escolher outro. */
  async forgetAdapter(): Promise<void> {
    this.generation += 1;
    this.teardown();
    await deleteSetting(SETTING_ADAPTER_ID);
    await deleteSetting(SETTING_ADAPTER_NAME);
    this.update({ hasSavedAdapter: false, adapterName: null, adapters: [], client: null, attempt: 0, error: null });
    await this.runCycle();
  }

  /** Força um novo ciclo (por exemplo, para repetir o scan). */
  async rescan(): Promise<void> {
    await this.runCycle();
  }

  /** Pede ao sistema para ligar o Bluetooth (mostra o diálogo do Android). */
  async enableBluetooth(): Promise<void> {
    try {
      await this.manager.enable();
    } catch {
      // O utilizador recusou ou o sistema não deixou: o ecrã continua em `bluetoothOff`.
    }
  }

  /** Tenta ligar até conseguir, com espera crescente entre tentativas (1 s, 2 s, 5 s, 10 s, 10 s...). */
  private async connectWithRetry(id: string, name: string | null, gen: number): Promise<void> {
    let attempt = 0;
    while (gen === this.generation) {
      try {
        await this.connectOnce(id, name, gen);
        return;
      } catch (err) {
        if (gen !== this.generation) return;
        this.update({
          status: 'lost',
          client: null,
          attempt: attempt + 1,
          error: err instanceof Error ? err.message : String(err),
        });
        await sleep(nextBackoffMs(attempt));
        attempt += 1;
      }
    }
  }

  private async connectOnce(id: string, name: string | null, gen: number): Promise<void> {
    this.update({ status: 'connecting', client: null });

    const device = await this.manager.connectToDevice(id, { timeout: CONNECT_TIMEOUT_MS });
    if (gen !== this.generation) {
      await this.manager.cancelDeviceConnection(id).catch(() => {});
      return;
    }

    this.connectedId = id;
    this.disconnectSubscription?.remove();
    this.disconnectSubscription = this.manager.onDeviceDisconnected(id, () =>
      this.handleDisconnected(id, name, gen)
    );

    try {
      this.update({ status: 'initializing' });
      const client = await Elm327Client.discover(device);
      await client.initializeProtocol();

      if (gen !== this.generation) {
        client.destroy();
        return;
      }

      const resolvedName = device.name ?? name;
      // Guarda o adaptador para as próximas vezes ligarem sozinhas. Se falhar, a ligação continua válida.
      await setSetting(SETTING_ADAPTER_ID, id).catch(() => {});
      if (resolvedName) await setSetting(SETTING_ADAPTER_NAME, resolvedName).catch(() => {});

      this.update({
        status: 'ready',
        client,
        attempt: 0,
        error: null,
        hasSavedAdapter: true,
        adapterName: resolvedName,
      });
    } catch (err) {
      this.disconnectSubscription?.remove();
      this.disconnectSubscription = null;
      this.connectedId = null;
      await this.manager.cancelDeviceConnection(id).catch(() => {});
      throw err;
    }
  }

  /** O adaptador caiu depois de estar `ready` (mota desligada, fora de alcance, BLE a falhar). */
  private handleDisconnected(id: string, name: string | null, gen: number): void {
    // Durante `connecting`/`initializing` quem trata das falhas é o ciclo de tentativas.
    if (gen !== this.generation || this.snapshot.status !== 'ready') return;

    this.disconnectSubscription?.remove();
    this.disconnectSubscription = null;
    this.snapshot.client?.destroy();
    this.connectedId = null;
    this.update({ status: 'lost', client: null, attempt: 0, error: 'Ligação ao adaptador perdida.' });
    void this.connectWithRetry(id, name, gen);
  }

  /** Para o scan e fecha a ligação e subscrições do ciclo atual. */
  private teardown(): void {
    this.manager.stopDeviceScan();
    this.disconnectSubscription?.remove();
    this.disconnectSubscription = null;
    this.snapshot.client?.destroy();
    if (this.connectedId) {
      void this.manager.cancelDeviceConnection(this.connectedId).catch(() => {});
      this.connectedId = null;
    }
  }
}
