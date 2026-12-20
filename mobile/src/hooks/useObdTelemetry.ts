import { useCallback, useEffect, useRef, useState } from 'react';
import BackgroundService from 'react-native-background-actions';
import { Elm327Client } from '../ble/Elm327Client';
import { OBD_PIDS } from '../obd/pids';
import {
  parseEngineCoolantTemp,
  parseEngineRpm,
  parseThrottlePosition,
  parseVehicleSpeed,
} from '../obd/pidParser';
import { TripRecorder } from '../recording/TripRecorder';
import type { TelemetrySample } from '../types/telemetry';

const POLL_INTERVAL_MS = 150;

/**
 * Opções do foreground service Android usado durante a gravação: mantém o processo vivo
 * (com wake lock) e mostra uma notificação persistente, para que o polling de PIDs não seja
 * suspenso pelo Doze/App Standby quando o ecrã bloqueia ou a app vai para segundo plano.
 */
const RECORDING_SERVICE_OPTIONS = {
  taskName: 'ApexLogTelemetry',
  taskTitle: 'ApexLog a gravar viagem',
  taskDesc: 'A recolher telemetria OBD2 da mota em segundo plano...',
  taskIcon: { name: 'ic_launcher', type: 'mipmap' },
  color: '#10b981',
  foregroundServiceType: ['connectedDevice' as const],
  parameters: {},
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface UseObdTelemetryResult {
  latestSample: TelemetrySample | null;
  isRecording: boolean;
  pointsRecorded: number;
  lastError: string | null;
  startTripRecording: (motorcycleId: string) => Promise<void>;
  /** Devolve o id da viagem fechada (ou null se não havia nenhuma a gravar). */
  stopTripRecording: () => Promise<string | null>;
}

/**
 * Faz o polling contínuo dos PIDs OBD2 (RPM, velocidade, acelerador, temperatura) e, durante
 * a gravação, entrega cada amostra ao `TripRecorder`, que a escreve no SQLite do telemóvel
 * (sem rede nem API). Uma leitura falhada fica `null`, nunca 0.
 *
 * Fora da gravação, o polling corre num `setInterval` normal (só serve para as gauges ao
 * vivo, é dispensável se o Android o suspender). Durante a gravação, corre dentro de um
 * foreground service (`react-native-background-actions`) para continuar com o ecrã bloqueado.
 */
export function useObdTelemetry(elm: Elm327Client | null): UseObdTelemetryResult {
  const [latestSample, setLatestSample] = useState<TelemetrySample | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [pointsRecorded, setPointsRecorded] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);

  const isRecordingRef = useRef(false);
  const isBusyRef = useRef(false);
  const recorderRef = useRef<TripRecorder | null>(null);
  if (recorderRef.current === null) {
    recorderRef.current = new TripRecorder((message) => setLastError(message));
  }

  const pollOnce = useCallback(async () => {
    if (!elm || isBusyRef.current) return;
    isBusyRef.current = true;

    try {
      // Um timeout num PID deixa só esse campo a null (a amostra não se perde toda).
      const query = (pid: string) => elm.queryPid(pid).catch(() => '');
      const rpmResponse = await query(OBD_PIDS.ENGINE_RPM);
      const speedResponse = await query(OBD_PIDS.VEHICLE_SPEED);
      const throttleResponse = await query(OBD_PIDS.THROTTLE_POSITION);
      const tempResponse = await query(OBD_PIDS.ENGINE_COOLANT_TEMP);

      const sample: TelemetrySample = {
        t: Date.now(),
        rpm: parseEngineRpm(rpmResponse),
        speedKmh: parseVehicleSpeed(speedResponse),
        throttlePct: parseThrottlePosition(throttleResponse),
        engineTempC: parseEngineCoolantTemp(tempResponse),
      };

      setLatestSample(sample);

      if (isRecordingRef.current) {
        recorderRef.current?.push(sample);
        setPointsRecorded((count) => count + 1);
      }
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Falha na leitura de PIDs OBD2.');
    } finally {
      isBusyRef.current = false;
    }
  }, [elm]);

  // Polling "leve" só para as gauges ao vivo quando não se está a gravar; para durante a
  // gravação para não colidir com o loop do foreground service (o ELM327 só aceita um
  // comando de cada vez).
  useEffect(() => {
    if (!elm || isRecording) return undefined;

    const intervalId = setInterval(() => {
      void pollOnce();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [elm, isRecording, pollOnce]);

  const startTripRecording = useCallback(
    async (motorcycleId: string) => {
      const recorder = recorderRef.current!;
      setLastError(null);
      await recorder.start(motorcycleId);

      setPointsRecorded(0);
      isRecordingRef.current = true;
      setIsRecording(true);

      try {
        await BackgroundService.start(async () => {
          while (BackgroundService.isRunning()) {
            await pollOnce();
            await sleep(POLL_INTERVAL_MS);
          }
        }, RECORDING_SERVICE_OPTIONS);
      } catch (err) {
        // Sem foreground service não há gravação fiável: fecha a viagem acabada de abrir.
        isRecordingRef.current = false;
        setIsRecording(false);
        await recorder.stop().catch(() => {});
        throw err;
      }
    },
    [pollOnce]
  );

  const stopTripRecording = useCallback(async () => {
    // Deixa de entregar amostras já, mas só passa a "parado" na UI depois de a viagem fechar:
    // se o fecho falhar, o botão continua em "Finalizar" e dá para tentar de novo.
    isRecordingRef.current = false;

    try {
      await BackgroundService.stop();
    } catch (err) {
      console.log('Erro ao parar o foreground service:', err);
    }

    const tripId = await recorderRef.current!.stop();
    setIsRecording(false);
    return tripId;
  }, []);

  useEffect(() => {
    return () => {
      if (isRecordingRef.current) {
        BackgroundService.stop().catch(() => {});
        // Fecha também a viagem, para não ficar um recorder com timer vivo depois de a UI desmontar.
        void recorderRef.current?.stop().catch(() => {});
      }
    };
  }, []);

  return { latestSample, isRecording, pointsRecorded, lastError, startTripRecording, stopTripRecording };
}
