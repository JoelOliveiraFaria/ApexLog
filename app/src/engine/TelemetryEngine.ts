import { AppState } from 'react-native';
import BackgroundService from 'react-native-background-actions';
import * as Location from 'expo-location';
import type { Elm327Client } from '../ble/Elm327Client';
import { IgnitionTracker } from '../ble/connectionRules';
import { getConnectionManager } from '../ble/connectionSingleton';
import { deleteTrip, getTrip } from '../data/tripRepository';
import { OBD_PIDS } from '../obd/pids';
import {
  parseEngineCoolantTemp,
  parseEngineRpm,
  parseThrottlePosition,
  parseVehicleSpeed,
} from '../obd/pidParser';
import {
  AutoRecordTracker,
  DEFAULT_AUTO_CONFIG,
  isTripTooShort,
  type AutoRecordConfig,
} from '../recording/autoRecordRules';
import { TripRecorder } from '../recording/TripRecorder';
import { hasLocationPermission } from '../system/location';
import { notificationColor } from '../theme';
import type { TelemetrySample } from '../types/telemetry';

const POLL_INTERVAL_MS = 150;
/** Com a mota desligada (ECU sem resposta) sonda devagar até ela voltar. */
const IGNITION_OFF_POLL_MS = 5000;
/** Sem adaptador não há nada para ler: o ciclo só serve para decidir fins de viagem e abranda. */
const NO_ADAPTER_POLL_MS = 3000;
/** Sem adaptador e sem viagem a gravar, o serviço pára ao fim disto (volta a arrancar quando a app é aberta). */
const NO_ADAPTER_SERVICE_STOP_MS = 20 * 60 * 1000;
/** RPM, velocidade e acelerador lêem-se em todos os ciclos; a temperatura muda devagar. */
const TEMP_INTERVAL_MS = 2000;
/** Uma velocidade mais velha que isto já não serve para decidir se a mota anda. */
const SPEED_STALE_MS = 2500;
/** Uma posição GPS mais velha que isto não é juntada às leituras. */
const GPS_STALE_MS = 5000;
/** Posições com erro estimado acima disto (em metros) são ignoradas: desenhariam o percurso aos saltos. */
const GPS_MAX_ACCURACY_M = 50;

const NOTIFICATION_IDLE = 'Ligado à mota. A viagem começa sozinha quando arrancares.';
const NOTIFICATION_WAITING = 'À espera da mota. Abre a app antes de arrancar.';
const NOTIFICATION_RECORDING = 'A gravar viagem...';

type ForegroundServiceType = 'connectedDevice' | 'location';

function serviceOptions(withLocation: boolean, description: string) {
  const types: ForegroundServiceType[] = withLocation ? ['connectedDevice', 'location'] : ['connectedDevice'];
  return {
    taskName: 'ApexLogTelemetry',
    taskTitle: 'ApexLog',
    taskDesc: description,
    taskIcon: { name: 'ic_launcher', type: 'mipmap' },
    color: notificationColor,
    // O tipo "localização" só se pede com a permissão concedida: sem ela o Android recusa o serviço.
    foregroundServiceType: types,
    parameters: {},
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface TripClosedInfo {
  /** Id da viagem guardada; null se foi descartada por ser demasiado curta. */
  tripId: string | null;
  discarded: boolean;
  /** True se a viagem tinha começado sozinha (e não pelo botão manual). */
  auto: boolean;
}

export interface EngineSnapshot {
  latestSample: TelemetrySample | null;
  isRecording: boolean;
  /** Instante de início da viagem em curso (para o cronómetro); null quando não está a gravar. */
  recordingStartedAt: number | null;
  pointsRecorded: number;
  lastError: string | null;
  /** True quando a ECU deixou de responder a vários ciclos seguidos (mota desligada). */
  ignitionOff: boolean;
}

export interface EngineConfig {
  /** Mota ativa; sem ela a gravação automática não arranca. */
  motorcycleId: string | null;
  autoEnabled: boolean;
  autoConfig: AutoRecordConfig;
  gpsEnabled: boolean;
}

type Listener = () => void;

const INITIAL_SNAPSHOT: EngineSnapshot = {
  latestSample: null,
  isRecording: false,
  recordingStartedAt: null,
  pointsRecorded: 0,
  lastError: null,
  ignitionOff: false,
};

/**
 * O motor da telemetria: lê os PIDs OBD2, grava as viagens no SQLite (através do `TripRecorder`),
 * junta o GPS, decide sozinho quando a viagem começa e acaba, e mantém vivo o serviço em primeiro
 * plano que deixa tudo isto correr com o ecrã bloqueado.
 *
 * Vive fora do React, uma só vez por processo. Antes vivia dentro de um hook e morria com a árvore
 * de componentes: deslizar a app das recentes (o Android destrói a atividade e desmonta o React)
 * fechava a viagem, parava o serviço e o Bluetooth. Agora o ecrã só se liga a este motor para o ver
 * e comandar, e pode ser fechado e reaberto sem o interromper.
 */
class TelemetryEngine {
  private snapshot: EngineSnapshot = INITIAL_SNAPSHOT;
  private readonly listeners = new Set<Listener>();
  private config: EngineConfig = {
    motorcycleId: null,
    autoEnabled: true,
    autoConfig: DEFAULT_AUTO_CONFIG,
    gpsEnabled: true,
  };
  private onTripClosed: ((info: TripClosedInfo) => void) | null = null;

  private readonly recorder = new TripRecorder((message) => this.update({ lastError: message }));
  private readonly ignitionTracker = new IgnitionTracker();
  private readonly autoTracker = new AutoRecordTracker();

  private client: Elm327Client | null = null;
  private connectionAttached = false;
  private isBusy = false;
  private transition = false;
  private autoStarted = false;
  private loopId = 0;
  private ignitionOff = false;
  private lastSample: TelemetrySample | null = null;
  private lastDataAt: number | null = null;
  private lastAdapterAt = Date.now();
  private temp: { value: number | null; at: number } = { value: null, at: 0 };
  private position: { lat: number; lon: number; t: number } | null = null;
  private gpsSubscription: Location.LocationSubscription | null = null;

  readonly subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): EngineSnapshot => this.snapshot;

  /** Id da viagem que o motor tem aberta agora (para o arranque não a "recuperar" por engano). */
  get currentTripId(): string | null {
    return this.recorder.currentTripId;
  }

  private update(patch: Partial<EngineSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  setConfig(config: Partial<EngineConfig>): void {
    this.config = { ...this.config, ...config };
    this.autoTracker.setConfig(this.config.autoConfig);
  }

  setOnTripClosed(handler: ((info: TripClosedInfo) => void) | null): void {
    this.onTripClosed = handler;
  }

  /** Passa a ler o cliente do adaptador diretamente do ConnectionManager (uma vez; fica ligado). */
  private attachConnection(): void {
    if (this.connectionAttached) return;
    this.connectionAttached = true;

    const manager = getConnectionManager();
    this.setClient(manager.getSnapshot().client);
    manager.subscribe((connection) => this.setClient(connection.client));
  }

  /** Novo cliente (ligação inicial ou reconexão): recomeça sem o estado "mota desligada". */
  private setClient(client: Elm327Client | null): void {
    if (client === this.client) return;
    this.client = client;
    this.ignitionTracker.reset();
    this.ignitionOff = false;
    this.temp = { value: null, at: 0 };
    if (client) this.lastAdapterAt = Date.now();
    this.update({ ignitionOff: false });
    this.updateNotification();
    // O adaptador voltou com a app visível mas o serviço tinha parado por inatividade: arranca outra vez.
    if (client) void this.ensureServiceStarted();
  }

  /**
   * Garante que o serviço em primeiro plano (e o ciclo de leitura que corre dentro dele) está a
   * correr. Só arranca com a app visível: o Android 12+ recusa arrancá-lo a partir do segundo plano
   * (e no 14, com o tipo "localização", rebenta). Chamar quando as permissões do Bluetooth já foram
   * dadas; é idempotente.
   */
  async ensureServiceStarted(): Promise<void> {
    if (AppState.currentState !== 'active') return;
    this.attachConnection();
    if (BackgroundService.isRunning()) return;

    this.lastAdapterAt = Date.now(); // recomeça a contar o tempo sem adaptador

    try {
      // Com a localização concedida o serviço declara também o tipo "localização" (Android 14+),
      // para o GPS continuar a funcionar com o ecrã bloqueado.
      const withLocation = this.config.gpsEnabled && (await hasLocationPermission());
      await BackgroundService.start(async () => {
        await this.runLoop(() => BackgroundService.isRunning());
      }, serviceOptions(withLocation, this.notificationText()));
    } catch (err) {
      this.update({
        lastError: err instanceof Error ? err.message : 'Não foi possível iniciar o serviço em segundo plano.',
      });
      // Plano B: o mesmo ciclo no JavaScript normal, só enquanto a app está em primeiro plano.
      void this.runLoop(() => !BackgroundService.isRunning());
    }
  }

  /**
   * O ciclo de leitura. Cada chamada substitui a anterior (`loopId`), por isso nunca há dois ciclos
   * a ler o adaptador ao mesmo tempo, mesmo que o serviço seja arrancado mais do que uma vez.
   */
  private async runLoop(isAlive: () => boolean): Promise<void> {
    const myId = ++this.loopId;
    while (this.loopId === myId && isAlive()) {
      await this.pollOnce();
      this.autoTick();
      if (this.shouldStopIdleService()) {
        BackgroundService.stop().catch(() => {});
        break;
      }
      await sleep(this.pollDelayMs());
    }
  }

  private pollDelayMs(): number {
    if (!this.client) return NO_ADAPTER_POLL_MS;
    return this.ignitionOff ? IGNITION_OFF_POLL_MS : POLL_INTERVAL_MS;
  }

  /**
   * Sem adaptador há muito tempo e sem viagem a gravar: o serviço (e o seu wake lock) só gasta bateria.
   * Nunca pára com a app à frente do utilizador, que o poderia querer e não o conseguiria reiniciar.
   */
  private shouldStopIdleService(): boolean {
    if (this.client) {
      this.lastAdapterAt = Date.now();
      return false;
    }
    if (AppState.currentState === 'active') {
      this.lastAdapterAt = Date.now();
      return false;
    }
    return !this.recorder.isRecording && Date.now() - this.lastAdapterAt > NO_ADAPTER_SERVICE_STOP_MS;
  }

  private notificationText(): string {
    if (this.recorder.isRecording) return NOTIFICATION_RECORDING;
    return this.client ? NOTIFICATION_IDLE : NOTIFICATION_WAITING;
  }

  private updateNotification(): void {
    if (!BackgroundService.isRunning()) return;
    BackgroundService.updateNotification({ taskDesc: this.notificationText() }).catch(() => {});
  }

  private async pollOnce(): Promise<void> {
    const client = this.client;
    if (!client || this.isBusy) return;
    this.isBusy = true;

    try {
      // Um timeout num PID deixa só esse campo a null (a amostra não se perde toda).
      const query = (pid: string) => client.queryPid(pid).catch(() => '');
      const rpmResponse = await query(OBD_PIDS.ENGINE_RPM);
      const speedResponse = await query(OBD_PIDS.VEHICLE_SPEED);
      const throttleResponse = await query(OBD_PIDS.THROTTLE_POSITION);

      if (Date.now() - this.temp.at >= TEMP_INTERVAL_MS) {
        const tempResponse = await query(OBD_PIDS.ENGINE_COOLANT_TEMP);
        this.temp = { value: parseEngineCoolantTemp(tempResponse), at: Date.now() };
      }

      const now = Date.now();
      const position = this.position;
      const hasFreshPosition = position !== null && now - position.t <= GPS_STALE_MS;

      const sample: TelemetrySample = {
        t: now,
        rpm: parseEngineRpm(rpmResponse),
        speedKmh: parseVehicleSpeed(speedResponse),
        throttlePct: parseThrottlePosition(throttleResponse),
        engineTempC: this.temp.value,
        lat: hasFreshPosition ? position.lat : null,
        lon: hasFreshPosition ? position.lon : null,
      };

      const hasData = sample.rpm !== null || sample.speedKmh !== null;
      if (hasData) this.lastDataAt = sample.t;
      this.ignitionOff = this.ignitionTracker.record(hasData);
      this.lastSample = sample;

      const patch: Partial<EngineSnapshot> = { latestSample: sample, ignitionOff: this.ignitionOff };
      if (this.recorder.isRecording) {
        this.recorder.push(sample);
        patch.pointsRecorded = this.snapshot.pointsRecorded + 1;
      }
      this.update(patch);
    } catch (err) {
      this.update({ lastError: err instanceof Error ? err.message : 'Falha na leitura de PIDs OBD2.' });
    } finally {
      this.isBusy = false;
    }
  }

  /** Chamado a cada ciclo: decide se a viagem deve começar ou acabar sozinha. */
  private autoTick(): void {
    const now = Date.now();
    const sample = this.lastSample;
    const speedKmh = sample && now - sample.t <= SPEED_STALE_MS ? sample.speedKmh : null;

    const decision = this.autoTracker.tick({
      now,
      speedKmh,
      connectionReady: this.client !== null,
      ignitionOff: this.ignitionOff,
      recording: this.recorder.isRecording,
    });
    if (decision === 'none' || this.transition) return;
    // Com a gravação automática desligada nas Definições só se grava à mão.
    if (decision === 'start' && !this.config.autoEnabled) return;

    if (decision === 'start') {
      const motorcycleId = this.config.motorcycleId;
      if (!motorcycleId) return;
      this.startRecording(motorcycleId, true).catch((err) =>
        this.update({ lastError: err instanceof Error ? err.message : 'Falha ao iniciar a viagem.' })
      );
    } else {
      this.stopRecording(this.autoEndedAt()).catch((err) =>
        this.update({ lastError: err instanceof Error ? err.message : 'Falha ao fechar a viagem.' })
      );
    }
  }

  /** O fim é o último instante em que a ECU respondeu, nunca antes do início da viagem. */
  private autoEndedAt(): number | undefined {
    const endedAt = Math.max(this.lastDataAt ?? 0, this.snapshot.recordingStartedAt ?? 0);
    return endedAt > 0 ? endedAt : undefined;
  }

  /** Liga o GPS durante a viagem (se estiver ativo nas definições e a permissão concedida). */
  private async startGps(): Promise<void> {
    if (this.gpsSubscription || !this.config.gpsEnabled) return;
    if (!(await hasLocationPermission())) return;

    try {
      this.gpsSubscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 3 },
        (location) => {
          const { latitude, longitude, accuracy } = location.coords;
          if (accuracy !== null && accuracy > GPS_MAX_ACCURACY_M) return;
          this.position = { lat: latitude, lon: longitude, t: Date.now() };
        }
      );
    } catch (err) {
      this.update({ lastError: err instanceof Error ? `GPS indisponível: ${err.message}` : 'GPS indisponível.' });
    }
  }

  private stopGps(): void {
    this.gpsSubscription?.remove();
    this.gpsSubscription = null;
    this.position = null;
  }

  private async startRecording(motorcycleId: string, auto: boolean): Promise<void> {
    if (this.transition) return;
    this.transition = true;
    try {
      this.update({ lastError: null });
      await this.recorder.start(motorcycleId);

      this.autoStarted = auto;
      // Uma viagem manual recomeça as regras do zero: não herda, por exemplo, uma ECU "sem resposta" antiga.
      if (!auto) this.autoTracker.reset();
      this.update({ pointsRecorded: 0, recordingStartedAt: Date.now(), isRecording: true });
      this.updateNotification();
      void this.startGps();
    } finally {
      this.transition = false;
    }
  }

  private async stopRecording(endedAt?: number): Promise<string | null> {
    if (this.transition) return null;
    this.transition = true;
    try {
      const wasAuto = this.autoStarted;

      // Se o fecho falhar lança o erro e a viagem continua aberta (a UI continua em "a gravar").
      const tripId = await this.recorder.stop(endedAt);
      if (!tripId) return null;

      this.autoStarted = false;
      this.autoTracker.markStopped();
      this.update({ isRecording: false, recordingStartedAt: null });
      this.updateNotification();
      this.stopGps();

      // Só as viagens automáticas se descartam: um arranque falso não deve encher a lista,
      // mas uma viagem iniciada à mão foi pedida de propósito.
      let discarded = false;
      if (wasAuto) {
        const trip = await getTrip(tripId);
        if (trip && trip.endedAt !== null && isTripTooShort(trip.endedAt - trip.startedAt, trip.distanceKm)) {
          await deleteTrip(tripId);
          discarded = true;
        }
      }

      this.onTripClosed?.({ tripId: discarded ? null : tripId, discarded, auto: wasAuto });
      return discarded ? null : tripId;
    } finally {
      this.transition = false;
    }
  }

  /** Início manual da viagem (botão). */
  async startTripRecording(motorcycleId: string): Promise<void> {
    await this.startRecording(motorcycleId, false);
  }

  /** Fim manual da viagem (botão). Devolve o id da viagem fechada, ou null se não havia nenhuma. */
  async stopTripRecording(): Promise<string | null> {
    return this.stopRecording();
  }
}

/** O único motor do processo. */
export const telemetryEngine = new TelemetryEngine();
