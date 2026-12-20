import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import {
  telemetryEngine,
  type EngineSnapshot,
  type TripClosedInfo,
} from '../engine/TelemetryEngine';
import { DEFAULT_AUTO_CONFIG, type AutoRecordConfig } from '../recording/autoRecordRules';

export type { TripClosedInfo };

export interface UseObdTelemetryOptions {
  /** Mota ativa; sem ela a gravação automática não arranca. */
  motorcycleId: string | null;
  /** Gravação automática ligada e respetivos limiares (vêm das Definições). */
  autoRecord?: { enabled: boolean; config: AutoRecordConfig };
  /** Gravar a posição GPS em cada viagem (para o mapa do percurso). */
  gpsEnabled?: boolean;
  /** Chamado sempre que uma viagem fecha (manual ou automática), para a UI atualizar a lista. */
  onTripClosed?: (info: TripClosedInfo) => void;
  /**
   * True quando o serviço em segundo plano pode arrancar: as permissões do Bluetooth já foram dadas e
   * a app está visível (o Android 12+ não deixa arrancar um serviço em primeiro plano do segundo plano).
   */
  serviceReady?: boolean;
}

export interface UseObdTelemetryResult extends EngineSnapshot {
  startTripRecording: (motorcycleId: string) => Promise<void>;
  /** Devolve o id da viagem fechada (ou null se não havia nenhuma a gravar). */
  stopTripRecording: () => Promise<string | null>;
}

/**
 * Liga o ecrã ao `TelemetryEngine`, que lê o adaptador, grava as viagens e decide sozinho quando
 * começam e acabam. O motor vive fora do React, por isso fechar e reabrir o ecrã (por exemplo,
 * deslizar a app das recentes) não interrompe a gravação: este hook só mostra o estado e envia comandos.
 */
export function useObdTelemetry(options: UseObdTelemetryOptions): UseObdTelemetryResult {
  const snapshot = useSyncExternalStore(telemetryEngine.subscribe, telemetryEngine.getSnapshot);

  const autoEnabled = options.autoRecord?.enabled ?? true;
  const autoConfig = options.autoRecord?.config ?? DEFAULT_AUTO_CONFIG;
  const gpsEnabled = options.gpsEnabled ?? true;

  useEffect(() => {
    telemetryEngine.setConfig({ motorcycleId: options.motorcycleId, autoEnabled, autoConfig, gpsEnabled });
  }, [options.motorcycleId, autoEnabled, autoConfig, gpsEnabled]);

  const onTripClosedRef = useRef(options.onTripClosed);
  onTripClosedRef.current = options.onTripClosed;
  useEffect(() => {
    telemetryEngine.setOnTripClosed((info) => onTripClosedRef.current?.(info));
    return () => telemetryEngine.setOnTripClosed(null);
  }, []);

  useEffect(() => {
    if (options.serviceReady) void telemetryEngine.ensureServiceStarted();
  }, [options.serviceReady]);

  const startTripRecording = useCallback((motorcycleId: string) => telemetryEngine.startTripRecording(motorcycleId), []);
  const stopTripRecording = useCallback(() => telemetryEngine.stopTripRecording(), []);

  return { ...snapshot, startTripRecording, stopTripRecording };
}
