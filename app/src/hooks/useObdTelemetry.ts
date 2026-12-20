import { useCallback, useEffect, useRef, useState } from 'react';
import BackgroundService from 'react-native-background-actions';
import { Elm327Client } from '../ble/Elm327Client';
import { IgnitionTracker } from '../ble/connectionRules';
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
import type { TelemetrySample } from '../types/telemetry';

const POLL_INTERVAL_MS = 150;
/** Com a mota desligada (ECU sem resposta) sonda devagar até ela voltar. */
const IGNITION_OFF_POLL_MS = 5000;
/** RPM, velocidade e acelerador lêem-se em todos os ciclos; a temperatura muda devagar. */
const TEMP_INTERVAL_MS = 2000;
/** Uma velocidade mais velha que isto já não serve para decidir se a mota anda. */
const SPEED_STALE_MS = 2500;

const NOTIFICATION_IDLE = 'Ligado à mota. A viagem começa sozinha quando arrancares.';
const NOTIFICATION_RECORDING = 'A gravar viagem...';

/**
 * Foreground service Android que corre desde que o adaptador fica pronto (não só ao gravar):
 * mantém o processo vivo (com wake lock) e mostra uma notificação persistente, para que o
 * polling de PIDs, a deteção de arranque e a reconexão não sejam suspensos pelo Doze/App Standby
 * quando o ecrã bloqueia ou a app vai para segundo plano. O Android 12+ não deixa arrancar um
 * serviço em primeiro plano a partir do segundo plano, por isso arranca com a app aberta e fica.
 */
const SERVICE_OPTIONS = {
  taskName: 'ApexLogTelemetry',
  taskTitle: 'ApexLog',
  taskDesc: NOTIFICATION_IDLE,
  taskIcon: { name: 'ic_launcher', type: 'mipmap' },
  color: '#10b981',
  foregroundServiceType: ['connectedDevice' as const],
  parameters: {},
};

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

export interface UseObdTelemetryOptions {
  /** Mota ativa; sem ela a gravação automática não arranca. */
  motorcycleId: string | null;
  /** Gravação automática ligada e respetivos limiares (vêm das Definições). */
  autoRecord?: { enabled: boolean; config: AutoRecordConfig };
  /** Chamado sempre que uma viagem fecha (manual ou automática), para a UI atualizar a lista. */
  onTripClosed?: (info: TripClosedInfo) => void;
}

export interface UseObdTelemetryResult {
  latestSample: TelemetrySample | null;
  isRecording: boolean;
  /** Instante de início da viagem em curso (para o cronómetro); null quando não está a gravar. */
  recordingStartedAt: number | null;
  pointsRecorded: number;
  lastError: string | null;
  /** True quando a ECU deixou de responder a vários ciclos seguidos (mota desligada). */
  ignitionOff: boolean;
  startTripRecording: (motorcycleId: string) => Promise<void>;
  /** Devolve o id da viagem fechada (ou null se não havia nenhuma a gravar). */
  stopTripRecording: () => Promise<string | null>;
}

/**
 * Faz o polling contínuo dos PIDs OBD2 (RPM, velocidade, acelerador, temperatura) e grava as
 * amostras no SQLite do telemóvel (sem rede nem API) através do `TripRecorder`. Uma leitura
 * falhada fica `null`, nunca 0.
 *
 * Gravação automática: a viagem começa quando a velocidade passa de 5 km/h durante 3 s e acaba
 * quando a mota desliga ou o Bluetooth está perdido há 3 min (ver `AutoRecordTracker`). O botão
 * manual continua a funcionar. Viagens automáticas com menos de 1 min ou 200 m são descartadas.
 *
 * O cliente ELM327 é lido por uma ref: quando o adaptador reconecta e o `elm` muda, o ciclo
 * (que corre dentro do foreground service, arrancado com o cliente antigo) passa a usar o novo.
 */
export function useObdTelemetry(
  elm: Elm327Client | null,
  options: UseObdTelemetryOptions
): UseObdTelemetryResult {
  const [latestSample, setLatestSample] = useState<TelemetrySample | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(null);
  const [pointsRecorded, setPointsRecorded] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [ignitionOff, setIgnitionOff] = useState(false);
  const [serviceFailed, setServiceFailed] = useState(false);

  const elmRef = useRef<Elm327Client | null>(elm);
  const motorcycleIdRef = useRef<string | null>(options.motorcycleId);
  const onTripClosedRef = useRef(options.onTripClosed);
  const isBusyRef = useRef(false);
  const transitionRef = useRef(false);
  const serviceStartedRef = useRef(false);
  const autoStartedRef = useRef(false);
  const lastSampleRef = useRef<TelemetrySample | null>(null);
  const lastDataAtRef = useRef<number | null>(null);
  const ignitionTrackerRef = useRef(new IgnitionTracker());
  const ignitionOffRef = useRef(false);
  const autoTrackerRef = useRef(new AutoRecordTracker());
  const tempRef = useRef<{ value: number | null; at: number }>({ value: null, at: 0 });
  const recorderRef = useRef<TripRecorder | null>(null);
  if (recorderRef.current === null) {
    recorderRef.current = new TripRecorder((message) => setLastError(message));
  }

  const autoEnabledRef = useRef(true);

  motorcycleIdRef.current = options.motorcycleId;
  onTripClosedRef.current = options.onTripClosed;
  autoEnabledRef.current = options.autoRecord?.enabled ?? true;
  autoTrackerRef.current.setConfig(options.autoRecord?.config ?? DEFAULT_AUTO_CONFIG);

  // Novo cliente (ligação inicial ou reconexão): recomeça sem o estado "mota desligada".
  useEffect(() => {
    elmRef.current = elm;
    ignitionTrackerRef.current.reset();
    ignitionOffRef.current = false;
    setIgnitionOff(false);
    tempRef.current = { value: null, at: 0 };
  }, [elm]);

  const pollDelayMs = useCallback(
    () => (ignitionOffRef.current ? IGNITION_OFF_POLL_MS : POLL_INTERVAL_MS),
    []
  );

  const setNotification = useCallback((recording: boolean) => {
    if (!serviceStartedRef.current) return;
    BackgroundService.updateNotification({
      taskDesc: recording ? NOTIFICATION_RECORDING : NOTIFICATION_IDLE,
    }).catch(() => {});
  }, []);

  const startRecording = useCallback(
    async (motorcycleId: string, auto: boolean) => {
      const recorder = recorderRef.current!;
      setLastError(null);
      await recorder.start(motorcycleId);

      autoStartedRef.current = auto;
      setPointsRecorded(0);
      setRecordingStartedAt(Date.now());
      setIsRecording(true);
      setNotification(true);
    },
    [setNotification]
  );

  const stopRecording = useCallback(
    async (endedAt?: number): Promise<string | null> => {
      const recorder = recorderRef.current!;
      const wasAuto = autoStartedRef.current;

      // Se o fecho falhar lança o erro e a viagem continua aberta (a UI continua em "a gravar").
      const tripId = await recorder.stop(endedAt);
      if (!tripId) return null;

      autoStartedRef.current = false;
      autoTrackerRef.current.markStopped();
      setIsRecording(false);
      setRecordingStartedAt(null);
      setNotification(false);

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

      onTripClosedRef.current?.({ tripId: discarded ? null : tripId, discarded, auto: wasAuto });
      return discarded ? null : tripId;
    },
    [setNotification]
  );

  /** Chamado a cada ciclo: decide se a viagem deve começar ou acabar sozinha. */
  const autoTick = useCallback(() => {
    const recorder = recorderRef.current!;
    const now = Date.now();
    const sample = lastSampleRef.current;
    const speedKmh = sample && now - sample.t <= SPEED_STALE_MS ? sample.speedKmh : null;

    const decision = autoTrackerRef.current.tick({
      now,
      speedKmh,
      connectionReady: elmRef.current !== null,
      ignitionOff: ignitionOffRef.current,
      recording: recorder.isRecording,
    });
    if (decision === 'none' || transitionRef.current) return;
    // Com a gravação automática desligada nas Definições só se grava à mão.
    if (decision === 'start' && !autoEnabledRef.current) return;

    transitionRef.current = true;
    if (decision === 'start') {
      const motorcycleId = motorcycleIdRef.current;
      if (!motorcycleId) {
        transitionRef.current = false;
        return;
      }
      startRecording(motorcycleId, true)
        .catch((err) => setLastError(err instanceof Error ? err.message : 'Falha ao iniciar a viagem.'))
        .finally(() => {
          transitionRef.current = false;
        });
    } else {
      // O fim é o último instante em que a ECU respondeu, não o de quando se deu por isso.
      stopRecording(lastDataAtRef.current ?? undefined)
        .catch((err) => setLastError(err instanceof Error ? err.message : 'Falha ao fechar a viagem.'))
        .finally(() => {
          transitionRef.current = false;
        });
    }
  }, [startRecording, stopRecording]);

  const pollOnce = useCallback(async () => {
    const client = elmRef.current;
    if (!client || isBusyRef.current) return;
    isBusyRef.current = true;

    try {
      // Um timeout num PID deixa só esse campo a null (a amostra não se perde toda).
      const query = (pid: string) => client.queryPid(pid).catch(() => '');
      const rpmResponse = await query(OBD_PIDS.ENGINE_RPM);
      const speedResponse = await query(OBD_PIDS.VEHICLE_SPEED);
      const throttleResponse = await query(OBD_PIDS.THROTTLE_POSITION);

      if (Date.now() - tempRef.current.at >= TEMP_INTERVAL_MS) {
        const tempResponse = await query(OBD_PIDS.ENGINE_COOLANT_TEMP);
        tempRef.current = { value: parseEngineCoolantTemp(tempResponse), at: Date.now() };
      }

      const sample: TelemetrySample = {
        t: Date.now(),
        rpm: parseEngineRpm(rpmResponse),
        speedKmh: parseVehicleSpeed(speedResponse),
        throttlePct: parseThrottlePosition(throttleResponse),
        engineTempC: tempRef.current.value,
      };

      const hasData = sample.rpm !== null || sample.speedKmh !== null;
      if (hasData) lastDataAtRef.current = sample.t;
      const isOff = ignitionTrackerRef.current.record(hasData);
      ignitionOffRef.current = isOff;
      setIgnitionOff((previous) => (previous === isOff ? previous : isOff));

      lastSampleRef.current = sample;
      setLatestSample(sample);

      const recorder = recorderRef.current!;
      if (recorder.isRecording) {
        recorder.push(sample);
        setPointsRecorded((count) => count + 1);
      }
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Falha na leitura de PIDs OBD2.');
    } finally {
      isBusyRef.current = false;
    }
  }, []);

  // Arranca o foreground service (e com ele o ciclo de leitura) assim que há adaptador pronto.
  // Fica ativo durante reconexões: o Android 12+ não deixa arrancá-lo do segundo plano.
  useEffect(() => {
    if (!elm || serviceStartedRef.current) return;
    serviceStartedRef.current = true;

    BackgroundService.start(async () => {
      while (BackgroundService.isRunning()) {
        await pollOnce();
        autoTick();
        await sleep(pollDelayMs());
      }
    }, SERVICE_OPTIONS).catch((err) => {
      serviceStartedRef.current = false;
      setServiceFailed(true);
      setLastError(err instanceof Error ? err.message : 'Não foi possível iniciar o serviço em segundo plano.');
    });
  }, [elm, pollOnce, autoTick, pollDelayMs]);

  // Plano B se o serviço não arrancar (por exemplo, sem permissão de notificações): o mesmo
  // ciclo corre no JavaScript normal, só enquanto a app está em primeiro plano.
  useEffect(() => {
    if (!elm || !serviceFailed) return undefined;

    let cancelled = false;
    (async () => {
      while (!cancelled) {
        await pollOnce();
        autoTick();
        await sleep(pollDelayMs());
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [elm, serviceFailed, pollOnce, autoTick, pollDelayMs]);

  const startTripRecording = useCallback(
    async (motorcycleId: string) => {
      await startRecording(motorcycleId, false);
    },
    [startRecording]
  );

  const stopTripRecording = useCallback(() => stopRecording(), [stopRecording]);

  useEffect(() => {
    return () => {
      // Ao desmontar fecha a viagem (se houver) e pára o serviço, para não ficar nada vivo.
      void recorderRef.current?.stop().catch(() => {});
      if (serviceStartedRef.current) {
        BackgroundService.stop().catch(() => {});
        serviceStartedRef.current = false;
      }
    };
  }, []);

  return {
    latestSample,
    isRecording,
    recordingStartedAt,
    pointsRecorded,
    lastError,
    ignitionOff,
    startTripRecording,
    stopTripRecording,
  };
}
